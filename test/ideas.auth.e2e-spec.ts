import { afterAll, beforeAll, describe, it } from 'vitest';
import request from 'supertest';
import type { INestApplication } from '@nestjs/common';

import { closeTestApp, getTestApp } from './support/db-harness';

describe('ideas auth (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await getTestApp();
  });

  afterAll(async () => {
    await closeTestApp();
  });

  it('list_requires_auth', async () => {
    await request(app.getHttpServer()).get('/api/v1/ideas').expect(401);
  });
});