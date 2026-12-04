/**
 * The line under a job's title: `company · location · workMode` (D14), with an
 * empty part and its separator left out, so a job with only a company reads as
 * the company alone and never as "Company ·".
 */
export function placeLine(job: {
  company?: string | null
  location?: string | null
  workMode?: string | null
}): string {
  return [job.company, job.location, job.workMode]
    .map(part => part?.trim())
    .filter(Boolean)
    .join(' · ')
}
