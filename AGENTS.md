# Innovation Hub BRT API

NestJS + Prisma + PostgreSQL. Padrão alinhado ao `nexxus-mice-api`.

## Comandos

```bash
pnpm install
cp -n .env.example .env   # Aspire Postgres: porta 5434
pnpm exec prisma generate
pnpm exec prisma migrate deploy
pnpm run prisma:seed      # admin@brt.local e colaborador@brt.local / Admin@123
pnpm start:dev
```

Health: `GET /api/v1/health` · Swagger (dev): `/api/docs`

## Próximas features

Especificação ERALDINHO: `../innovation-hub-brt-specs/features/eraldinho-module-discovery/PLAN.md`

Standards Nexxus (referência): `../../nexxus-mice-workspace/nexxus-mice-specs/_standards/nestjs-api-standards.md`