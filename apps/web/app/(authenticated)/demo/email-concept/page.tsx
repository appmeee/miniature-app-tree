"use client"

import { EmailReaderConcept, demoEmails } from '@/components/email/email-reader-concept'

export default function EmailConceptPage() {
  return (
    <div className="h-screen w-screen overflow-hidden bg-black">
      <EmailReaderConcept emails={demoEmails} className="h-full" />
    </div>
  )
}
