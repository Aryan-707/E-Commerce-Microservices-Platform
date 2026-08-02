"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ShippingFormInputs } from "@repo/types";
import useCartStore from "@/stores/cartStore";
import { useAuth } from "@/lib/auth";

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => {
      open: () => void;
      on: (event: string, cb: (res: { error?: { description?: string } }) => void) => void;
    };
  }
}

function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof window === "undefined") {
      resolve(false);
      return;
    }
    if (window.Razorpay) {
      resolve(true);
      return;
    }
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

const RazorpayPaymentForm = ({
  shippingForm,
}: {
  shippingForm: ShippingFormInputs;
}) => {
  const router = useRouter();
  const { cart, clearCart } = useCartStore();
  const { getToken, isLoaded } = useAuth();

  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    getToken().then((t) => setToken(t));
  }, [getToken]);

  if (!isLoaded) {
    return <div className="text-sm text-gray-500">Loading...</div>;
  }

  if (!token) {
    return (
      <div className="text-sm text-gray-600">
        Please{" "}
        <Link href="/sign-in" className="underline font-medium text-gray-900">
          sign in
        </Link>{" "}
        to continue to payment.
      </div>
    );
  }

  const totalAmount = cart.reduce(
    (sum, item) => sum + item.price * item.quantity,
    0
  );

  const handlePay = async () => {
    setError("");
    setLoading(true);

    try {
      const scriptLoaded = await loadRazorpayScript();
      if (!scriptLoaded || !window.Razorpay) {
        setError("Unable to load Razorpay Checkout SDK.");
        setLoading(false);
        return;
      }

      const paymentServiceUrl = process.env.NEXT_PUBLIC_PAYMENT_SERVICE_URL;
      const createRes = await fetch(
        `${paymentServiceUrl}/sessions/create-order`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ cart }),
        }
      );

      const orderData = await createRes.json();
      if (!createRes.ok || !orderData.orderId) {
        setError(orderData.message || "Failed to initiate Razorpay order.");
        setLoading(false);
        return;
      }

      const razorpay = new window.Razorpay({
        key: orderData.keyId || process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID,
        amount: orderData.amount,
        currency: orderData.currency,
        name: "E-Commerce Platform",
        description: "Order Payment",
        order_id: orderData.orderId,
        prefill: {
          name: shippingForm.name,
          email: shippingForm.email,
          contact: shippingForm.phone,
        },
        notes: {
          address: `${shippingForm.address}, ${shippingForm.city}`,
        },
        handler: async (response: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) => {
          const verifyRes = await fetch(
            `${paymentServiceUrl}/sessions/verify-payment`,
            {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${token}`,
              },
              body: JSON.stringify({
                ...response,
                email: shippingForm.email,
                cart,
              }),
            }
          );

          if (!verifyRes.ok) {
            const verifyErr = await verifyRes.json().catch(() => ({}));
            setError(verifyErr.message || "Payment verification failed.");
            setLoading(false);
            return;
          }

          clearCart();
          router.push(
            `/return?order_id=${encodeURIComponent(
              response.razorpay_order_id
            )}&payment_id=${encodeURIComponent(response.razorpay_payment_id)}`
          );
        },
        modal: {
          ondismiss: () => {
            setLoading(false);
          },
        },
      });

      razorpay.on("payment.failed", (resp) => {
        setError(resp.error?.description || "Payment failed. Please try again.");
        setLoading(false);
      });

      razorpay.open();
    } catch {
      setError("Unexpected error while starting Razorpay checkout.");
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="border border-gray-200 rounded-md p-4 bg-gray-50 text-sm space-y-1">
        <p className="font-medium text-gray-800">Razorpay Checkout</p>
        <p className="text-gray-600">
          Delivering to {shippingForm.name}, {shippingForm.address},{" "}
          {shippingForm.city}
        </p>
        <p className="font-semibold text-gray-900 pt-1">
          Amount to pay: ₹{totalAmount.toFixed(2)}
        </p>
      </div>

      {error && (
        <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded px-3 py-2">
          {error}
        </p>
      )}

      <button
        type="button"
        disabled={loading || cart.length === 0}
        onClick={handlePay}
        className="w-full bg-gray-900 hover:bg-gray-800 text-white py-2.5 rounded-lg text-sm font-medium disabled:opacity-50 cursor-pointer"
      >
        {loading ? "Processing..." : "Pay with Razorpay"}
      </button>
    </div>
  );
};

export default RazorpayPaymentForm;
