"use client";

import { useState } from "react";
import {
  EmailReaderConcept,
  demoEmails,
} from "@/components/email/email-reader-concept";
import { toast } from "sonner";

export default function EmailConceptPage() {
  const [emails, setEmails] = useState(demoEmails);

  const handleStar = (id: string) => {
    setEmails((prev) =>
      prev.map((e) => (e.id === id ? { ...e, isStarred: !e.isStarred } : e)),
    );
    const email = emails.find((e) => e.id === id);
    toast.success(email?.isStarred ? "Unstarred" : "Starred");
  };

  const handleArchive = (id: string) => {
    setEmails((prev) => prev.filter((e) => e.id !== id));
    toast.success("Archived");
  };

  const handleDelete = (id: string) => {
    setEmails((prev) => prev.filter((e) => e.id !== id));
    toast.success("Deleted");
  };

  return (
    <div className="h-screen w-screen overflow-hidden bg-background">
      <EmailReaderConcept
        emails={emails}
        onStarEmail={handleStar}
        onArchiveEmail={handleArchive}
        onDeleteEmail={handleDelete}
        className="h-full"
      />
    </div>
  );
}
