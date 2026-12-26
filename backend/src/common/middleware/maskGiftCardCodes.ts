import type { NextFunction, Request, Response } from 'express';
import { maskGiftCardCodesInText } from '../../modules/gift-cards/giftCard.mask.js';

/**
 * Mounted in front of every /admin route. Unless the caller is a super admin,
 * every gift card code anywhere in a JSON answer (the gift card list, order
 * details and notes, customer pages, the activity log) is cut to its last
 * four characters. Done on the finished JSON so no screen can forget it.
 * req.admin is read when the answer is sent, after the route's own
 * authentication has run.
 */
const maskGiftCardCodes = (req: Request, res: Response, next: NextFunction): void => {
  const send = res.json.bind(res);
  res.json = (body?: unknown) => {
    if (req.admin?.role === 'super_admin' || body === undefined) return send(body);
    return send(JSON.parse(maskGiftCardCodesInText(JSON.stringify(body))));
  };
  next();
};

export default maskGiftCardCodes;
