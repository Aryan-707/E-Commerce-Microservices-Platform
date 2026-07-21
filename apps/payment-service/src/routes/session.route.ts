import { Router, Request, Response } from "express";
import { prisma } from "@repo/product-db";
import { CartItemsType } from "@repo/types";
import { shouldBeUser } from "../middleware/authMiddleware.js";
import {
  getRazorpayClient,
  verifyRazorpayPaymentSignature,
} from "../utils/razorpay.js";
import { producer } from "../utils/kafka.js";

const router: Router = Router();

router.post(
  "/create-order",
  shouldBeUser,
  async (req: Request, res: Response) => {
    const { cart }: { cart: CartItemsType } = req.body;
    const userId = req.userId as string;

    if (!Array.isArray(cart) || cart.length === 0) {
      return res.status(400).json({ message: "Cart cannot be empty!" });
    }

    try {
      const productIds = [...new Set(cart.map((item) => item.id))];
      const dbProducts = await prisma.product.findMany({
        where: { id: { in: productIds } },
      });
      const priceById = new Map(dbProducts.map((p) => [p.id, p]));

      let totalMinorUnits = 0;
      const lineItems = [];

      for (const item of cart) {
        const dbProduct = priceById.get(item.id);
        if (!dbProduct) {
          return res
            .status(400)
            .json({ message: `Product ${item.id} not found!` });
        }
        const unitPriceMinor = dbProduct.price * 100;
        totalMinorUnits += unitPriceMinor * item.quantity;
        lineItems.push({
          name: dbProduct.name,
          quantity: item.quantity,
          price: unitPriceMinor,
        });
      }

      const razorpay = getRazorpayClient();
      const currency = process.env.RAZORPAY_CURRENCY || "INR";

      const order = await razorpay.orders.create({
        amount: totalMinorUnits,
        currency,
        receipt: `rcpt_${Date.now()}_${userId.slice(0, 8)}`,
        notes: {
          userId,
          products: JSON.stringify(lineItems).slice(0, 500),
        },
      });

      return res.status(200).json({
        orderId: order.id,
        amount: order.amount,
        currency: order.currency,
        keyId: process.env.RAZORPAY_KEY_ID,
      });
    } catch (error) {
      console.log(error);
      return res
        .status(500)
        .json({ message: "Failed to create Razorpay order", error });
    }
  }
);

router.post(
  "/verify-payment",
  shouldBeUser,
  async (req: Request, res: Response) => {
    const {
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
      email,
      cart,
    } = req.body as {
      razorpay_order_id?: string;
      razorpay_payment_id?: string;
      razorpay_signature?: string;
      email?: string;
      cart?: CartItemsType;
    };

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return res
        .status(400)
        .json({ message: "Missing Razorpay verification parameters!" });
    }

    const valid = verifyRazorpayPaymentSignature({
      orderId: razorpay_order_id,
      paymentId: razorpay_payment_id,
      signature: razorpay_signature,
    });

    if (!valid) {
      return res.status(400).json({ message: "Invalid payment signature!" });
    }

    try {
      const razorpay = getRazorpayClient();
      const order = await razorpay.orders.fetch(razorpay_order_id);

      let products: Array<{ name: string; quantity: number; price: number }> = [];
      if (typeof order.notes?.products === "string") {
        try {
          products = JSON.parse(order.notes.products);
        } catch {
          products = [];
        }
      }
      if (products.length === 0 && Array.isArray(cart)) {
        products = cart.map((item) => ({
          name: item.name,
          quantity: item.quantity,
          price: item.price * 100,
        }));
      }

      await producer
        .send("payment.successful", {
          value: {
            userId: req.userId,
            email: email || "",
            amount: Number(order.amount),
            status: "success",
            products,
          },
        })
        .catch((err) => {
          console.warn("Kafka payment.successful warning:", err?.message || err);
        });

      return res.status(200).json({
        status: "complete",
        paymentStatus: "paid",
        orderId: razorpay_order_id,
        paymentId: razorpay_payment_id,
      });
    } catch (error) {
      console.log(error);
      return res
        .status(500)
        .json({ message: "Payment verification failed", error });
    }
  }
);

router.get("/:order_id", async (req: Request, res: Response) => {
  const { order_id } = req.params;
  try {
    const razorpay = getRazorpayClient();
    const order = await razorpay.orders.fetch(order_id as string);

    return res.status(200).json({
      status: order.status,
      paymentStatus: order.status === "paid" ? "paid" : "unpaid",
      amount: order.amount,
      currency: order.currency,
    });
  } catch (error) {
    console.log(error);
    return res.status(404).json({ message: "Razorpay order not found" });
  }
});

export default router;
