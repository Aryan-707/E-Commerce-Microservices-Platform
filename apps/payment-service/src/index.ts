import express, { NextFunction, Request, Response } from "express";
import cors from "cors";
import { shouldBeUser } from "./middleware/authMiddleware.js";
import sessionRoute from "./routes/session.route.js";
import webhookRoute from "./routes/webhooks.route.js";
import { consumer, producer } from "./utils/kafka.js";
import { runKafkaSubscriptions } from "./utils/subscriptions.js";

const app = express();
app.use(
  cors({
    origin: ["http://localhost:3002", "http://localhost:3003"],
    credentials: true,
  })
);

// Mount Razorpay webhook before express.json() so raw body signature verification stays intact.
app.use("/webhooks", webhookRoute);
app.use(express.json());

app.get("/health", (_req: Request, res: Response) => {
  return res.status(200).json({
    status: "ok",
    uptime: process.uptime(),
    timestamp: Date.now(),
  });
});

app.get("/test", shouldBeUser, (req: Request, res: Response) => {
  return res.status(200).json({
    message: "Payment service authenticated!",
    userId: req.userId,
  });
});

app.use("/sessions", sessionRoute);

app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
  console.log(err);
  return res
    .status(err.status || 500)
    .json({ message: err.message || "Internal Server Error!" });
});

const start = async () => {
  try {
    await Promise.all([
      producer.connect().catch((err) => {
        console.warn("Kafka producer warning (payment-service):", err?.message || err);
      }),
      consumer.connect().catch((err) => {
        console.warn("Kafka consumer warning (payment-service):", err?.message || err);
      }),
    ]);
    await runKafkaSubscriptions().catch((err) => {
      console.warn("Kafka subscription warning (payment-service):", err?.message || err);
    });
    const port = Number(process.env.PORT) || 8002;
    app.listen(port, () => {
      console.log(`Payment service is running on port ${port}`);
    });
  } catch (error) {
    console.log(error);
    process.exit(1);
  }
};

start();
