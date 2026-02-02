export const openApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'Workflow Orchestration API',
    description: 'DAG-based workflow builder and execution',
    version: '1.0.0',
  },
  servers: [{ url: 'http://localhost:4000', description: 'Backend' }],
  paths: {
    '/api/v1/health': {
      get: {
        summary: 'Health check',
        responses: { 200: { description: 'OK' } },
      },
    },
    '/api/v1/workflows': {
      post: {
        summary: 'Create workflow',
        requestBody: {
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['name'],
                properties: { name: { type: 'string' }, description: { type: 'string' } },
              },
            },
          },
        },
        responses: { 201: { description: 'Created' }, 400: { description: 'Validation failed' } },
      },
      get: {
        summary: 'List workflows',
        responses: { 200: { description: 'List of workflows' } },
      },
    },
    '/api/v1/workflows/{id}': {
      get: {
        summary: 'Get workflow',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Workflow' }, 404: { description: 'Not found' } },
      },
      patch: {
        summary: 'Update workflow',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        requestBody: {
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: { name: { type: 'string' }, description: { type: 'string' } },
              },
            },
          },
        },
        responses: { 200: { description: 'Updated' }, 404: { description: 'Not found' } },
      },
      delete: {
        summary: 'Delete workflow',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 204: { description: 'Deleted' }, 404: { description: 'Not found' } },
      },
    },
    '/api/v1/workflows/{workflowId}/versions': {
      post: {
        summary: 'Create workflow version (DAG)',
        parameters: [{ name: 'workflowId', in: 'path', required: true, schema: { type: 'string' } }],
        requestBody: {
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['dag'],
                properties: {
                  dag: {
                    type: 'object',
                    required: ['nodes', 'edges'],
                    properties: {
                      nodes: { type: 'array', items: { type: 'object' } },
                      edges: { type: 'array', items: { type: 'object' } },
                    },
                  },
                },
              },
            },
          },
        },
        responses: { 201: { description: 'Created' }, 400: { description: 'Validation failed' }, 404: { description: 'Workflow not found' } },
      },
      get: {
        summary: 'List workflow versions',
        parameters: [{ name: 'workflowId', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'List of versions' }, 404: { description: 'Not found' } },
      },
    },
    '/api/v1/workflows/{workflowId}/versions/{versionId}': {
      get: {
        summary: 'Get workflow version',
        parameters: [
          { name: 'workflowId', in: 'path', required: true, schema: { type: 'string' } },
          { name: 'versionId', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: { 200: { description: 'Version' }, 404: { description: 'Not found' } },
      },
    },
    '/api/v1/workflows/{workflowId}/versions/{versionId}/execute': {
      post: {
        summary: 'Start execution',
        parameters: [
          { name: 'workflowId', in: 'path', required: true, schema: { type: 'string' } },
          { name: 'versionId', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: { 202: { description: 'Accepted' }, 404: { description: 'Not found' } },
      },
    },
    '/api/v1/workflows/{workflowId}/executions': {
      get: {
        summary: 'List executions',
        parameters: [{ name: 'workflowId', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'List of executions' }, 404: { description: 'Not found' } },
      },
    },
    '/api/v1/executions/{id}': {
      get: {
        summary: 'Get execution',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Execution' }, 404: { description: 'Not found' } },
      },
    },
    '/api/v1/executions/{id}/logs': {
      get: {
        summary: 'Get execution logs',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'List of node logs' }, 404: { description: 'Not found' } },
      },
    },
    '/api/v1/executions/{id}/logs/stream': {
      get: {
        summary: 'Stream execution logs (NDJSON)',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'NDJSON stream' }, 404: { description: 'Not found' } },
      },
    },
    '/api/v1/executions/{id}/pause': {
      patch: {
        summary: 'Pause execution',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Paused' }, 400: { description: 'Cannot pause' }, 404: { description: 'Not found' } },
      },
    },
    '/api/v1/executions/{id}/resume': {
      patch: {
        summary: 'Resume execution',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Resumed' }, 400: { description: 'Can only resume when paused' }, 404: { description: 'Not found' } },
      },
    },
    '/api/v1/executions/{id}/cancel': {
      patch: {
        summary: 'Cancel execution',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Cancelled' }, 400: { description: 'Cannot cancel' }, 404: { description: 'Not found' } },
      },
    },
    '/api/v1/runs/{id}/logs/stream': {
      get: {
        summary: 'Stream run logs (NDJSON) — alias for executions',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'NDJSON stream' }, 404: { description: 'Not found' } },
      },
    },
    '/api/v1/admin/plugins': {
      get: {
        summary: 'List plugin types (admin only)',
        parameters: [{ name: 'x-user-role', in: 'header', required: false, schema: { type: 'string', enum: ['admin', 'user'] } }],
        responses: { 200: { description: 'List of plugin types' }, 403: { description: 'Forbidden' } },
      },
    },
  },
};
