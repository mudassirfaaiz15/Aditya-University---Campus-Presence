import { defineConfig, loadEnv } from 'vite'
import chat from './api/chat.js'

export default defineConfig(({ mode }) => {
  for (const [name, value] of Object.entries(
    loadEnv(mode, process.cwd(), ''),
  )) {
    if (
      [
        'VITE_SUPABASE_URL',
        'VITE_SUPABASE_PUBLISHABLE_KEY',
        'AI_GATEWAY_API_KEY',
        'AI_GATEWAY_MODEL',
      ].includes(name)
    )
      process.env[name] ??= value
  }
  return {
    build: {
      rollupOptions: {
        output: {
          manualChunks: {
            react: ['react', 'react-dom', 'react-router-dom'],
            supabase: ['@supabase/supabase-js'],
          },
        },
      },
    },
    plugins: [
      {
        name: 'local-campus-chat',
        configureServer(server) {
          server.middlewares.use('/api/chat', async (request, response) => {
            response.status = (code) => {
              response.statusCode = code
              return response
            }
            response.json = (data) => {
              response.setHeader('Content-Type', 'application/json')
              response.end(JSON.stringify(data))
            }
            try {
              if (request.method === 'POST') {
                let body = ''
                for await (const chunk of request) {
                  body += chunk
                  if (body.length > 8192) {
                    response
                      .status(413)
                      .json({ error: 'Question is too large.' })
                    return
                  }
                }
                request.body = JSON.parse(body)
              }
              await chat(request, response)
            } catch (error) {
              response
                .status(error instanceof SyntaxError ? 400 : 502)
                .json({ error: 'Campus chat could not process that request.' })
            }
          })
        },
      },
    ],
  }
})
