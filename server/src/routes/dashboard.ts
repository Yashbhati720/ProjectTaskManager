import { Router } from "express";
import { TaskStatus } from "@prisma/client";
import { prisma } from "../prisma.js";
import { requireAuth } from "../middleware/auth.js";

export const dashboardRouter = Router();

dashboardRouter.get("/", requireAuth, async (req, res, next) => {
  try {
    const now = new Date();

    const tasks = await prisma.task.findMany({
      where: {
        assignedToId: req.user!.id,
        project: { members: { some: { userId: req.user!.id } } }
      },
      orderBy: [{ dueDate: "asc" }, { updatedAt: "desc" }],
      include: { project: true }
    });

    const statusCounts = tasks.reduce(
      (acc, t) => {
        acc.total += 1;
        acc.byStatus[t.status] = (acc.byStatus[t.status] ?? 0) + 1;
        if (t.dueDate && t.dueDate < now && t.status !== TaskStatus.DONE) acc.overdue += 1;
        return acc;
      },
      {
        total: 0,
        overdue: 0,
        byStatus: {} as Record<string, number>
      }
    );

    res.json({
      tasks,
      statusCounts
    });
  } catch (err) {
    next(err);
  }
});

