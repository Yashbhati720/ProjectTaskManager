import type { NextFunction, Request, Response } from "express";
import { ProjectRole } from "@prisma/client";
import { HttpError } from "../http.js";
import { prisma } from "../prisma.js";

export type ProjectContext = {
  projectId: string;
  role: ProjectRole;
};

declare module "express-serve-static-core" {
  interface Request {
    projectContext?: ProjectContext;
  }
}

export async function requireProjectMember(req: Request, _res: Response, next: NextFunction) {
  const projectId = (req.params.projectId || req.body?.projectId) as string | undefined;
  if (!projectId) return next(new HttpError(400, "Missing projectId"));
  if (!req.user) return next(new HttpError(401, "Unauthorized"));

  const membership = await prisma.projectMember.findUnique({
    where: { projectId_userId: { projectId, userId: req.user.id } }
  });
  if (!membership) return next(new HttpError(403, "Not a project member"));

  req.projectContext = { projectId, role: membership.role };
  return next();
}

export function requireProjectAdmin(req: Request, _res: Response, next: NextFunction) {
  if (!req.projectContext) return next(new HttpError(500, "Project context missing"));
  if (req.projectContext.role !== ProjectRole.ADMIN) {
    return next(new HttpError(403, "Admin role required"));
  }
  return next();
}

