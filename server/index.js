import { app } from './app.js'
import { port } from './port.js'

app.listen(port, '127.0.0.1', () => {
  console.log(`BriefReady API at http://127.0.0.1:${port}`)
})
