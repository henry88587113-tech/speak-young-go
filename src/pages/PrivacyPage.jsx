import React from "react";
import PolicyPageLayout from "@/components/policy/PolicyPageLayout";
import { privacySections } from "@/lib/policy/privacyContent";

export default function PrivacyPage() {
  return <PolicyPageLayout title="개인정보처리방침" versionLabel="초안 v0.1 (미시행)" sections={privacySections} />;
}