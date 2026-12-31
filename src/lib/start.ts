import { startSession, ValidationError } from '../db/repo'
import { toast } from '../ui/feedback'
import { go } from './router'

/** Start een training en opent ze. Kan dat niet, dan zie je waarom en kom je bij de training zelf uit. */
export async function startAndOpen(programId: string) {
  try {
    const s = await startSession(programId)
    go(`/sessie/${s.id}`)
  } catch (e) {
    if (!(e instanceof ValidationError)) throw e
    toast(e.message, true)
    go(`/schema/${encodeURIComponent(programId)}`)
  }
}
