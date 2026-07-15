import { Router, Request, Response } from "express";
import { shouldBeAdmin, shouldBeUser } from "../middleware/authMiddleware.js";
import { Order } from "@repo/order-db";
import { startOfMonth, subMonths } from "date-fns";
import { OrderChartType } from "@repo/types";

const router: Router = Router();

router.get("/user-orders", shouldBeUser, async (req: Request, res: Response) => {
  const orders = await Order.find({ userId: req.userId }).sort({
    createdAt: -1,
  });
  return res.status(200).json(orders);
});

router.get("/orders", shouldBeAdmin, async (req: Request, res: Response) => {
  const limitParam = req.query.limit;
  const limit =
    typeof limitParam === "string" && !Number.isNaN(Number(limitParam))
      ? Number(limitParam)
      : 0;
  const orders = await Order.find().limit(limit).sort({ createdAt: -1 });
  return res.status(200).json(orders);
});

router.get(
  "/order-chart",
  shouldBeAdmin,
  async (_req: Request, res: Response) => {
    const now = new Date();
    const sixMonthsAgo = startOfMonth(subMonths(now, 5));

    const raw = await Order.aggregate([
      {
        $match: {
          createdAt: { $gte: sixMonthsAgo, $lte: now },
        },
      },
      {
        $group: {
          _id: {
            year: { $year: "$createdAt" },
            month: { $month: "$createdAt" },
          },
          total: { $sum: 1 },
          successful: {
            $sum: {
              $cond: [{ $eq: ["$status", "success"] }, 1, 0],
            },
          },
        },
      },
      {
        $project: {
          _id: 0,
          year: "$_id.year",
          month: "$_id.month",
          total: 1,
          successful: 1,
        },
      },
      {
        $sort: { year: 1, month: 1 },
      },
    ]);

    const monthNames = [
      "January",
      "February",
      "March",
      "April",
      "May",
      "June",
      "July",
      "August",
      "September",
      "October",
      "November",
      "December",
    ];

    const results: OrderChartType[] = [];

    for (let i = 5; i >= 0; i--) {
      const d = subMonths(now, i);
      const year = d.getFullYear();
      const month = d.getMonth() + 1;

      const match = raw.find(
        (item) => item.year === year && item.month === month
      );

      results.push({
        month: monthNames[month - 1] as string,
        total: match ? match.total : 0,
        successful: match ? match.successful : 0,
      });
    }

    return res.status(200).json(results);
  }
);

export default router;
