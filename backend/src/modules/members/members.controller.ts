import type { Request, Response } from 'express';
import * as service from './members.service.js';

export async function create(req: Request, res: Response) {
  res.status(201).json({ data: await service.create(req.user!, req.validated.body) });
}

export async function list(req: Request, res: Response) {
  const { items, meta } = await service.list(req.validated.query);
  res.json({ data: items, meta });
}

export async function getMine(req: Request, res: Response) {
  res.json({ data: await service.getMine(req.user!) });
}

export async function getById(req: Request, res: Response) {
  res.json({ data: await service.getById(req.user!, req.validated.params.id) });
}

export async function update(req: Request, res: Response) {
  res.json({ data: await service.update(req.user!, req.validated.params.id, req.validated.body) });
}
