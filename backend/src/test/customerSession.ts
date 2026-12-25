import request from 'supertest';
import type { Server } from 'node:http';
import Customer from '../modules/customers/customer.model.js';

/**
 * A customer who has signed up and confirmed their email, signed in: what
 * most tests need. (Sign-up itself gives no session until the emailed code
 * is typed in; customers.api.test.ts covers that.) Returns the sign-in
 * response, so `.body.token` and `.body.customer` are there.
 */
export const signUpConfirmed = async (
  app: Server,
  details: { email: string; password: string; name: string; phone?: string }
) => {
  await request(app).post('/api/v1/customer/register').send(details);
  await Customer.updateOne(
    { email: details.email.toLowerCase() },
    { $set: { emailVerifiedAt: new Date() } }
  );
  return request(app)
    .post('/api/v1/customer/login')
    .send({ email: details.email, password: details.password });
};
