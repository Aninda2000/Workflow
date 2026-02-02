import { Express } from 'express';
import swaggerUi from 'swagger-ui-express';
import { openApiSpec } from '../openapi';
import workflowRoutes from './workflows';

export function registerRoutes(app: Express): void {
  app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(openApiSpec));
  app.get('/api/v1/openapi.json', (_req, res) => res.json(openApiSpec));
  app.use('/api/v1', workflowRoutes);
}
