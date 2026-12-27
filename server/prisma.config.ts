import { defineConfig } from 'prisma/config';
import { loadConfig } from './src/config/config.ts';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  datasource: { url: loadConfig().databaseUrl },
});
