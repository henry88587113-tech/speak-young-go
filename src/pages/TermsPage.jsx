import React from "react";
import PolicyPageLayout from "@/components/policy/PolicyPageLayout";
import { termsSections } from "@/lib/policy/termsContent";

export default function TermsPage() {
  return <PolicyPageLayout title="이용약관" versionLabel="초안 v0.1 (미시행)" sections={termsSections} />;
}