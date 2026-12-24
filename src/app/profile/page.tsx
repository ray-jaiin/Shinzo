import { settings } from "@/lib/server/settings";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { SectionPreview } from "@/components/section-preview";

export const metadata = { title: "My profile" };

export default async function Profile() {
  const config = settings();
  if (config) {
    // Match the private account guard. A different host would bounce back here.
    if ((await headers()).get("host") === new URL(config.origin).host) {
      redirect("/account");
    }
    return (
      <section className="pilot-panel mx-auto max-w-xl rounded-3xl bg-white" aria-labelledby="profile-title">
        <h1 id="profile-title">My profile</h1>
        <p className="mt-4">Private profiles are unavailable at this network address.</p>
        <p className="mt-3">On the laptop running AFTER HOURS, open</p>
        <code className="my-2 block select-all">{`${config.origin}/profile`}</code>
        <p>On a phone, use a secure connection to the laptop. A localhost address on your phone normally points to the phone itself.</p>
        <a className="pilot-entry mt-5" href="/">Back to home</a>
      </section>
    );
  }
  return <SectionPreview name="My profile" theme="profile" tagline="Your space."
    note="No account has been created. This preview doesn’t ask for personal details."
    questions={[
      ["Who can join?", "AfterHours is for verified NSUT students aged 18 or older. Registration is closed."],
      ["What will others see?", "Your display name, branch and graduation year will identify you in Scene and Wall. You’ll control photo visibility. Your email will remain private."],
      ["Is Rendezvous linked to my profile?", "You’ll use one account, but Rendezvous has a separate profile and requires your consent before you appear in discovery."]
    ]} />;
}
