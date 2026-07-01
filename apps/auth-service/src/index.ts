import express, { NextFunction, Request, Response } from "express";
import cors from "cors";
import { shouldBeAdmin } from "./middleware/authMiddleware.js";
import authRoute from "./routes/auth.route.js";
import userRoute from "./routes/user.route.js";
import { producer } from "./utils/kafka.js";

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

app.use("/auth", authRoute);
app.use("/users", shouldBeAdmin, userRoute);

app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
  console.log(err);
  return res
    .status(err.status || 500)
    .json({ message: err.message || "Internal Server Error!" });
});

const start = async () => {
  try {
    await producer.connect().catch((err) => {
      console.warn("Kafka producer connection warning (auth-service):", err?.message || err);
    });
    const port = Number(process.env.PORT) || 8003;
    app.listen(port, () => {
      console.log(`Auth service is running on ${port}`);
    });
  } catch (error) {
    console.log(error);
    process.exit(1);
  }
};

start();
