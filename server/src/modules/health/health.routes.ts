import { Router } from 'express';
import { getHealth } from './health.controller.js';

export const healthRouter = Router();

healthRouter.get('/', (_req, res) => {
  res.status(200).json({ ok: true, service: 'nilami-api', health: '/api/health' });
});
healthRouter.get('/health', getHealth);

