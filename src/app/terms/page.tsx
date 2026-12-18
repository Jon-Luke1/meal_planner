import type { Metadata } from "next";
import Link from "next/link";
import LegalPage from "@/components/LegalPage";
import { FREE_RECIPE_LIMIT, PLANS, REFERRAL_BONUS, REFERRAL_MAX } from "@/lib/billing";
import { LEGAL } from "@/lib/legal";

export const metadata: Metadata = { title: "Terms of Service" };

export default function Terms() {
  const mail = <a href={`mailto:${LEGAL.email}`}>{LEGAL.email}</a>;
  return (
    <LegalPage title="Terms of Service">
      <p>
        These terms are an agreement between you and {LEGAL.company} (“we”, “us”), which runs Get Groceries Get
        Cooking at {LEGAL.site} (the “app”). By creating an account or using the app, you agree to them. If you
        don’t agree, please don’t use the app.
      </p>

      <h2>Your account</h2>
      <ul>
        <li>You must be at least 13 years old to create an account.</li>
        <li>Give a real email address and keep your password to yourself. You’re responsible for what happens under your account.</li>
        <li>
          Accounts belong to a household. Everyone in a household can see and change its recipes, meal plans and
          grocery lists. Only share your invite code or invite link with people you want in your household.
        </li>
      </ul>

      <h2>Free plan and subscriptions</h2>
      <ul>
        <li>
          The app is free to use, with up to {FREE_RECIPE_LIMIT} saved recipes per household. No card is needed. We
          may change what the Free plan includes, but we won’t delete recipes you’ve already saved because of it.
        </li>
        <li>
          <strong>Sharing with friends:</strong> when someone signs up and creates a new household from your share
          link (or a recipe link you shared), both households get {REFERRAL_BONUS} more free recipe spots, for up to{" "}
          {REFERRAL_MAX} friends. Spots have no cash value. We may change or end this offer, and we may remove spots
          earned with fake or duplicate accounts; recipes already saved aren’t deleted.
        </li>
        <li>
          <strong>Unlimited</strong> lets your household save as many recipes as you like. It costs{" "}
          {PLANS.monthly.price} per month or {PLANS.yearly.price} per year (US dollars, plus any sales tax that
          applies). One subscription covers everyone in the household.
        </li>
        <li>
          <strong>Subscriptions renew automatically</strong> at the end of each month or year, and the card on file is
          charged in advance, until you cancel. If you subscribe while you have gifted Unlimited time, the first
          charge happens when the gift runs out.
        </li>
        <li>
          You can cancel anytime from <strong>Your plan → Manage plan</strong> in the app. Cancelling stops the next
          renewal, and you keep Unlimited until the end of the period you’ve paid for. After that your household is on
        the Free plan.
        </li>
        <li>
          Payments are handled by Stripe. We never see or store your full card number. If a payment fails, we may
          retry it, and you may be asked to update your card.
        </li>
        <li>
          We may change prices. We’ll tell you at least 30 days before a new price applies to your subscription, and
          you can cancel before it does.
        </li>
        <li>
          We may give some households free Unlimited access (for example, early supporters, or as a gift from another
          member). That’s at our discretion.
        </li>
      </ul>

      <h2 id="refunds">Refunds</h2>
      <p>
        Payments are non-refundable, and we don’t give refunds or credits for partly used periods, except where the
        law requires it. The Free plan is there so you can try the app first. If something went wrong, such as
        a charge you didn’t expect, email {mail} and we’ll look at it.
      </p>
      <p>
        If a subscription or gift ends, nothing is deleted. Your recipes, plans and lists stay in your account. On the
        Free plan you keep and can use every recipe you saved before, even past the limit, but you can’t add new
        ones until you’re under the limit or subscribe again.
      </p>

      <h2>Your content</h2>
      <ul>
        <li>
          Recipes, notes, plans and lists you add are yours. You give us permission to store them and show them to
          you, your household, and anyone you send a share link to, only so the app can work.
        </li>
        <li>
          When you import a recipe from another website, it’s saved for your personal use. Respect the original
          site’s terms and don’t republish other people’s recipes as your own.
        </li>
        <li>Anyone who has a recipe share link can view that recipe. Only send links to people you want to see it.</li>
      </ul>

      <h2>Nutrition and food safety</h2>
      <p>
        Calories and macros are estimates, worked out from USDA food data and the ingredient amounts in each recipe.
        They can be wrong and aren’t medical or dietary advice. Always check ingredients yourself for allergies and
        dietary needs, and follow safe food-handling practices.
      </p>

      <h2>Other services</h2>
      <p>
        The app links to or works with other services, such as recipe websites, Kroger and calendar apps. Their own
        terms and privacy policies apply when you use them, and we’re not responsible for them. Connecting a Kroger
        account is optional, and you can disconnect it anytime.
      </p>

      <h2>Acceptable use</h2>
      <p>
        Don’t misuse the app: no breaking into other accounts, overloading or scraping the service, uploading
        malware, or using it for anything illegal. We may suspend or close accounts that do.
      </p>

      <h2>Changes and availability</h2>
      <p>
        We’re always improving the app, so features may change. We aim to keep it running smoothly, but we can’t
        promise it will always be available or error-free. If we ever shut it down, we’ll give at least 30 days’
        notice and refund any unused part of a paid subscription.
      </p>

      <h2>Ending your account</h2>
      <p>
        You can stop using the app anytime. To delete your account and its data, use <strong>Delete my account</strong>
        on the Home tab, or email {mail}. See
        the <Link href="/privacy">Privacy Policy</Link> for what happens to your data.
      </p>

      <h2>Disclaimers and liability</h2>
      <p>
        The app is provided “as is”, without warranties of any kind, as far as the law allows. To the extent the law
        allows, we aren’t liable for indirect or consequential losses, and our total liability for any claim about
        the app is limited to what you paid us in the 12 months before the claim.
      </p>

      <h2>Governing law</h2>
      <p>
        These terms are governed by the laws of the State of {LEGAL.state}, USA. Any dispute will be handled by the
        state or federal courts located in {LEGAL.state}, unless the law where you live says otherwise.
      </p>

      <h2>Changes to these terms</h2>
      <p>
        We may update these terms. If a change is significant, we’ll tell you in the app or by email before it takes
        effect. Continuing to use the app after that means you accept the new terms.
      </p>

      <h2>Contact</h2>
      <p>Questions about these terms or your subscription: {mail}.</p>
    </LegalPage>
  );
}
