import type { Request, Response } from 'express';
import * as galleryService from './gallery.service.js';
import type { ListPublicGalleryQuery, UpsertGalleryPhotoInput } from './gallery.validators.js';

export const listPublicPhotos = async (req: Request, res: Response): Promise<void> => {
  const { lang } = req.query as unknown as ListPublicGalleryQuery;
  res.json(await galleryService.listPublicPhotos(lang));
};

export const listAdminPhotos = async (req: Request, res: Response): Promise<void> => {
  res.json(await galleryService.listAdminPhotos());
};

export const createPhoto = async (req: Request, res: Response): Promise<void> => {
  const photo = await galleryService.createPhoto(req.body as UpsertGalleryPhotoInput, req.file);
  res.status(201).json(photo);
};

export const updatePhoto = async (req: Request, res: Response): Promise<void> => {
  const photo = await galleryService.updatePhoto(
    req.params.id as string,
    req.body as UpsertGalleryPhotoInput,
    req.file
  );
  res.json(photo);
};

export const deletePhoto = async (req: Request, res: Response): Promise<void> => {
  await galleryService.deletePhoto(req.params.id as string);
  res.json({ message: 'Photo deleted' });
};
