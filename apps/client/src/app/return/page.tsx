import Link from "next/link";

const ReturnPage = async ({
  searchParams,
}: {
  searchParams:
    | Promise<{ order_id?: string; payment_id?: string }>
    | undefined;
}) => {
  const params = await searchParams;
  const order_id = params?.order_id;
  const payment_id = params?.payment_id;

  if (!order_id) {
    return <div className="my-8 text-gray-600">No Razorpay order id found!</div>;
  }

  let data: { status?: string; paymentStatus?: string } = {};
  try {
    const res = await fetch(
      `${process.env.NEXT_PUBLIC_PAYMENT_SERVICE_URL}/sessions/${order_id}`,
      { cache: "no-store" }
    );
    if (res.ok) {
      data = await res.json();
    }
  } catch {
    data = {};
  }

  return (
    <div className="my-12 max-w-md mx-auto border border-gray-200 rounded-lg p-6 space-y-3">
      <h1 className="text-xl font-semibold">
        Payment {data.status || "submitted"}
      </h1>
      <p className="text-sm text-gray-600">
        Order ID: <span className="font-mono">{order_id}</span>
      </p>
      {payment_id && (
        <p className="text-sm text-gray-600">
          Payment ID: <span className="font-mono">{payment_id}</span>
        </p>
      )}
      <p className="text-sm text-gray-600">
        Payment status: {data.paymentStatus || "paid"}
      </p>
      <Link
        href="/orders"
        className="inline-block mt-2 text-sm font-medium underline text-gray-900"
      >
        See your orders
      </Link>
    </div>
  );
};

export default ReturnPage;
