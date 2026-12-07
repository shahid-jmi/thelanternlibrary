import type { Request, Response } from 'express';
import * as gatheringService from './gathering.service.js';
import type { LangQuery, RegisterInput, UpsertGatheringInput } from './gathering.validators.js';

const idOf = (req: Request) => req.params.id as string;

export const getLiveGathering = async (req: Request, res: Response): Promise<void> => {
  const { lang } = req.query as unknown as LangQuery;
  res.json(await gatheringService.getLiveGathering(lang));
};

export const register = async (req: Request, res: Response): Promise<void> => {
  const result = await gatheringService.register(idOf(req), req.body as RegisterInput);
  res.status(201).json(result);
};

export const listAdminGatherings = async (req: Request, res: Response): Promise<void> => {
  res.json(await gatheringService.listAdminGatherings());
};

export const createGathering = async (req: Request, res: Response): Promise<void> => {
  res.status(201).json(await gatheringService.createGathering(req.body as UpsertGatheringInput));
};

export const updateGathering = async (req: Request, res: Response): Promise<void> => {
  res.json(await gatheringService.updateGathering(idOf(req), req.body as UpsertGatheringInput));
};

export const setLive = async (req: Request, res: Response): Promise<void> => {
  res.json(await gatheringService.setLive(idOf(req), (req.body as { isLive: boolean }).isLive));
};

export const deleteGathering = async (req: Request, res: Response): Promise<void> => {
  await gatheringService.deleteGathering(idOf(req));
  res.json({ message: 'Gathering deleted' });
};

export const listRegistrations = async (req: Request, res: Response): Promise<void> => {
  res.json(await gatheringService.listRegistrations(idOf(req)));
};

export const deleteRegistration = async (req: Request, res: Response): Promise<void> => {
  await gatheringService.deleteRegistration(idOf(req), req.params.registrationId as string);
  res.json({ message: 'Registration deleted' });
};
