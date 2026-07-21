import express, { Router, Request, Response } from "express";
import { producer } from "../utils/kafka.js";
import { verifyRazorpayWebhookSignature } from "../utils/razorpay.js";

const router: Router = Router();

router.get("/", (_req: Request, res: Response) => {
  return res.status(200).json({
    status: "ok webhook",
    uptime: process.uptime(),
    timestamp: Date.now(),
  });
});

router.post(
  "/razorpay",
  express.raw({ type: "application/json" }),
  async (req: Request, res: Response) => {
    const body = req.body as Buffer;
    const sig = (req.headers["x-razorpay-signature"] as string) || "";

    if (!verifyRazorpayWebhookSignature(body, sig)) {
      console.log("Razorpay webhook verification failed!");
      return res.status(400).json({ error: "Webhook verification failed!" });
    }

    const event = JSON.parse(body.toString("utf8")) as {
      event?: string;
      payload?: {
        payment?: {
          entity?: {
            id?: string;
            order_id?: string;
            amount?: number;
            email?: string;
            status?: string;
            notes?: Record<string, string>;
          };
        };
      };
    };

    if (event.event === "payment.captured" || event.event === "order.paid") {
      const payment = event.payload?.payment?.entity;
      let products: Array<{ name: string; quantity: number; price: number }> = [];
      if (payment?.notes?.products) {
        try {
          products = JSON.parse(payment.notes.products);
        } catch {
          products = [];
        }
      }

      await producer.send("payment.successful", {
        value: {
          userId: payment?.notes?.userId || "",
          email: payment?.email || "",
          amount: payment?.amount || 0,
          status: payment?.status === "captured" ? "success" : "failed",
          products,
        },
      });
    }

    return res.status(200).json({ received: true });
  }
);

export default router;
