import express, { NextFunction, Request, Response } from "express";
import cors from "cors";
import { shouldBeUser } from "./middleware/authMiddleware.js";
import { connectOrderDB } from "@repo/order-db";
import orderRoute from "./routes/order.js";
import { consumer, producer } from "./utils/kafka.js";
import { runKafkaSubscriptions } from "./utils/subscriptions.js";

const app = express();
app.use(
  cors({
    origin: ["http://localhost:3002", "http://localhost:3003"],
    credentials: true,
  })
);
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
    message: "Order service is authenticated!",
    userId: req.userId,
  });
});

app.use("/", orderRoute);

app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
  console.log(err);
  return res
    .status(err.status || 500)
    .json({ message: err.message || "Internal Server Error!" });
});

const start = async () => {
  try {
    await connectOrderDB();
    await Promise.all([
      producer.connect().catch((err) => {
        console.warn("Kafka producer warning (order-service):", err?.message || err);
      }),
      consumer.connect().catch((err) => {
        console.warn("Kafka consumer warning (order-service):", err?.message || err);
      }),
    ]);
    await runKafkaSubscriptions().catch((err) => {
      console.warn("Kafka subscription warning (order-service):", err?.message || err);
    });
    const port = Number(process.env.PORT) || 8001;
    app.listen(port, () => {
      console.log(`Order service is running on port ${port}`);
    });
  } catch (err) {
    console.log(err);
    process.exit(1);
  }
};

start();
