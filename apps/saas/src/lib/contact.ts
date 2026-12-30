// SPDX-License-Identifier: AGPL-3.0-only
export const WEB3FORMS_ENDPOINT = "https://api.web3forms.com/submit";
export const WEB3FORMS_ACCESS_KEY = "857b0f2d-d3cc-4de1-8196-f069874c8712";

export type ContactSubmission = {
  name: string;
  church: string;
  email: string;
  subject: string;
  message: string;
};

export async function submitContactForm(submission: ContactSubmission): Promise<boolean> {
  const formData = new FormData();
  formData.append("access_key", WEB3FORMS_ACCESS_KEY);
  formData.append("name", submission.name.trim());
  formData.append("church", submission.church.trim());
  formData.append("email", submission.email.trim());
  formData.append("subject", `[Hosanna] ${submission.subject}`);
  formData.append("message", submission.message.trim());

  try {
    const response = await fetch(WEB3FORMS_ENDPOINT, { method: "POST", body: formData });
    if (!response.ok) return false;
    const data: unknown = await response.json();
    return typeof data === "object" && data !== null && "success" in data && data.success === true;
  } catch {
    return false;
  }
}
