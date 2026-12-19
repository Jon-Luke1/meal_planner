import type { Metadata } from "next";
import LegalPage from "@/components/LegalPage";
import { LEGAL } from "@/lib/legal";

export const metadata: Metadata = { title: "Privacy Policy" };

export default function Privacy() {
  const mail = <a href={`mailto:${LEGAL.email}`}>{LEGAL.email}</a>;
  return (
    <LegalPage title="Privacy Policy" effective={LEGAL.privacyEffective}>
      <p>
        This policy explains what Get Groceries Get Cooking, run by {LEGAL.company} (“we”), collects, why, and who it’s
        shared with. The short version: we collect only what the app needs to work, we don’t sell your data, and we
        don’t show ads in the app or use third-party tracking or analytics tools.
      </p>

      <h2>What we collect</h2>
      <ul>
        <li><strong>Account:</strong> your email address and password. Passwords are stored securely hashed. We can’t see them.</li>
        <li>
          <strong>What you add:</strong> your household’s name and members, recipes (including links and photos from
          sites you import from, and photos you upload), meal plans, grocery lists, notes and settings.
        </li>
        <li>
          <strong>Billing:</strong> if you subscribe, Stripe collects your payment details. We keep only your Stripe
          customer ID and your plan’s status, type and renewal date. We never receive your full card number.
        </li>
        <li>
          <strong>Kroger (optional):</strong> if you connect a Kroger account, we store the access tokens Kroger gives
          us, your chosen store, and the products you’ve picked for grocery items. Disconnecting removes the tokens.
        </li>
        <li>
          <strong>How you found us:</strong> if you arrive from one of our ads or a link on another website, we note
          the ad campaign or the linking site’s name (not your browsing history) and save it with your household
          when you sign up, so we can tell which ads are worth paying for. This stays with us and isn’t shared
          with ad networks. If you sign up from a friend’s share link or a recipe they shared, we note which
          household invited you, so both households get their extra free recipes.
        </li>
        <li>
          <strong>Usage statistics:</strong> we count visits to our public pages (like the welcome page) per day,
          by page and by where the visit came from, without storing anything about the visitor. When you’re signed
          in, we note when you last used the app and which days you used it, so we know how many people use it.
        </li>
        <li>
          <strong>Feedback:</strong> if you send feedback from the app, we keep your message with your email
          address and household so we can read it and reply, and we email a copy to our support inbox.
        </li>
        <li>
          <strong>Technical data:</strong> our hosting provider keeps standard server logs (such as IP address,
          browser type and pages requested) for security and troubleshooting.
        </li>
      </ul>

      <h2>How we use it</h2>
      <p>
        To run the app: sign you in, sync your household’s data, work out nutrition, handle subscriptions, send
        account emails (like sign-up confirmation and password resets), answer support requests, and keep the
        service secure. We don’t sell or rent your information, and we don’t use it for advertising.
      </p>

      <h2>Who we share it with</h2>
      <ul>
        <li><strong>Your household:</strong> everyone in your household sees its recipes, plans and lists.</li>
        <li><strong>People you share with:</strong> anyone with a recipe share link can view that recipe.</li>
        <li>
          <strong>Popular recipes:</strong> recipes saved from public websites, with their ratings, are counted
          across all households to rank Popular this week on Discover. Other people can see and save those recipes
          (title, photo, ingredients, steps and nutrition), and how many households saved them, but never who saved
          or rated them. Recipes you type in yourself or add from a photo aren’t included.
        </li>
        <li>
          <strong>Service providers</strong> that run parts of the app for us, only for that purpose:
          Supabase (database and sign-in), Resend (sending account emails like sign-up confirmations and password
          resets, and passing your feedback to us), Vercel (hosting), and Stripe (payments).
        </li>
        <li>
          <strong>Nutrition lookups:</strong> ingredient names (never your account details) are sent to the USDA
          FoodData Central service to find nutrition facts.
        </li>
        <li>
          <strong>Recipe imports:</strong> when you import a link, our server fetches that page from the recipe site.
          We note which website and page it was and whether the import worked (not who imported it), so we can fix
          sites that don’t import well.
        </li>
        <li><strong>Kroger:</strong> only if you connect it, to search products and add items to your cart.</li>
        <li>
          <strong>Alexa:</strong> only if you link it. Amazon processes what you say under its own privacy notice and
          sends us the items you asked to add; we add them to your household’s list and can read your list back to
          Alexa. We keep only scrambled (hashed) linking keys, and you can unlink from Home → Account.
        </li>
        <li><strong>The law:</strong> if we’re required to by law, or to protect people’s safety or our rights.</li>
      </ul>

      <h2>Cookies and storage on your device</h2>
      <p>
        We use cookies to keep you signed in, remember your preferred recipe view, finish invite and share links
        after you sign up, remember which ad or website you came from until you sign up (for up to 30 days), and
        note the hour you were last active so it’s only recorded once an hour.
        The app also saves a few preferences in your browser, such as your macro targets. There are no third-party
        advertising or tracking cookies.
      </p>

      <h2>How long we keep it</h2>
      <p>
        We keep your data while your account is open. You can delete your account anytime with <strong>Delete my account</strong> at
        the bottom of the Home tab. If you’re the only one in your household, the household and everything in it are
        deleted too, and any subscription ends. You can also email {mail} and we’ll do it for you. Deleted data is gone
        right away from the app, and from our backups within 30 days, except for records we must keep by law (Stripe keeps payment records for tax and
        accounting). When the last member leaves a household, the household and its data are deleted.
      </p>

      <h2>Your choices and rights</h2>
      <p>
        You can see and edit most of your data in the app. You can also ask us to send you a copy, correct it or
        delete it by emailing {mail}. Depending on where you live (for example, California or the EU), you may have
        more rights, and we’ll honor them.
      </p>

      <h2>Security</h2>
      <p>
        Data is sent over encrypted connections (HTTPS), and each household’s data is kept separate by access rules in
        our database. No system is perfectly secure, but we work to protect your information and will let you know
        if a breach affects you.
      </p>

      <h2>Children</h2>
      <p>
        The app isn’t meant for children under 13, and we don’t knowingly collect their information. If you think a
        child has given us information, email {mail} and we’ll delete it.
      </p>

      <h2>Where data is stored</h2>
      <p>Our service providers may store and process data in the United States and other countries.</p>

      <h2>Changes</h2>
      <p>
        If we change this policy in a significant way, we’ll tell you in the app or by email. The date at the top
        shows when it last changed.
      </p>

      <h2>Contact</h2>
      <p>Privacy questions or requests: {mail}.</p>
    </LegalPage>
  );
}
