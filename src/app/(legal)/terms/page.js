import LegalPage, { P, List, A, Mail } from '@/components/legal/LegalPage';
import LEGAL from '@/data/legal';
import BRAND from '@/data/brand';

export const metadata = {
  title: 'Terms of Service',
  description: `The rules for using ${BRAND.name}: accounts, ordering guest posts, payments, content rules and disputes.`,
  alternates: { canonical: '/terms' },
};

const us = LEGAL.entity;

const sections = [
  {
    id: 'about',
    title: 'About these terms',
    body: (
      <>
        <P>
          {BRAND.name} ({LEGAL.website}) is operated by {us}{LEGAL.registrationNumber ? `, registration number ${LEGAL.registrationNumber}` : ''}
          {' '}(&ldquo;{BRAND.name}&rdquo;, &ldquo;we&rdquo;, &ldquo;us&rdquo;). These Terms of Service are an agreement between you and us. They apply
          when you visit the site, create an account, buy, or sell.
        </P>
        <P>
          These documents also form part of the agreement: our <A href="/privacy">Privacy Policy</A>, our <A href="/refund-policy">Refund &amp; Cancellation Policy</A> and,
          if you sell on {BRAND.name}, our <A href="/seller-terms">Seller &amp; Payout Terms</A>. By creating an account or placing an order you accept them.
          If you don&rsquo;t agree, please don&rsquo;t use the site.
        </P>
      </>
    ),
  },
  {
    id: 'service',
    title: 'What we do',
    body: (
      <>
        <P>
          {BRAND.name} is an online marketplace. Buyers (usually businesses, marketers and agencies) order sponsored articles, called guest posts,
          and link insertions on websites owned by independent publishers (&ldquo;sellers&rdquo;). We provide the listing, search, ordering, messaging
          and payment tools, and we review listings before they go live.
        </P>
        <P>
          We also sell packages and services that our own team delivers, sometimes with the help of partners: link packages, press releases and local
          citations. For these, your agreement is with us.
        </P>
        <List
          items={[
            'Each order for a listed website is an agreement between the buyer and the seller. The seller writes or publishes the content on their own website; we do not own or run those websites.',
            'Sellers are independent businesses, not our employees or agents.',
            'Our team checks the numbers shown on listings (such as Domain Rating, traffic and spam score) and dates each check. These numbers come from third-party tools, change over time and are estimates.',
            'We do not promise any search ranking, traffic, sales or other result from a guest post or link.',
          ]}
        />
      </>
    ),
  },
  {
    id: 'accounts',
    title: 'Your account',
    body: (
      <List
        items={[
          'You must be at least 18 and able to enter a binding contract. If you use the site for a company, you confirm you may accept these terms for it.',
          'Give accurate details and keep them up to date. One person or business may hold one buyer account and one seller account.',
          'Keep your password safe. You are responsible for what happens under your account; tell us at once if you think someone else has used it.',
          'Sellers must be approved by our team before their websites are shown to buyers.',
        ]}
      />
    ),
  },
  {
    id: 'ordering',
    title: 'Ordering a guest post',
    body: (
      <>
        <P>Each listing shows its price, link type (dofollow or nofollow), how long the link stays live, the usual turnaround and the seller&rsquo;s content rules. An order works like this:</P>
        <List
          items={[
            <><strong>You order with one form:</strong> your article (or the topic, if the publisher writes it), target URL and anchor text. The price shown when you order is the price you pay. Orders placed from the cart get these details on each order afterwards.</>,
            <><strong>The seller publishes</strong> the post within the listing&rsquo;s turnaround and sends you the live URL, which we check automatically. If they can&rsquo;t take the order, or the content breaks their rules or ours, they decline it and you get a full refund.</>,
            <><strong>You can cancel for free</strong> within 24 hours of ordering, as long as nothing has been published yet.</>,
            <><strong>You check the live post.</strong> If it matches the order, approve it. If you don&rsquo;t approve it or raise a problem within {LEGAL.autoApproveDays} days, the order is approved automatically.</>,
            <><strong>The order is complete</strong> and the seller is paid. The link is then covered by the guarantee described in our <A href="/refund-policy">Refund Policy</A>.</>,
          ]}
        />
      </>
    ),
  },
  {
    id: 'services',
    title: 'Packages and services',
    body: (
      <List
        items={[
          'A package or service page shows its price, size and usual delivery time, counted from the day our team starts. We check every order before starting; until then you can change its details or cancel it.',
          'Link packages: our team chooses websites that match what the package promises (such as Domain Rating, topic and link type). You don’t choose the individual websites.',
          'Link insertions: your link is added to an article that is already published. You can name the article; the publisher may suggest another.',
          'Press releases: we may edit or refuse news that is misleading or breaks our content rules. News sites decide themselves what they publish and for how long.',
          'Local citations: directories decide themselves what they accept, and some need days or weeks to approve a listing. You confirm that you may represent the business you send us.',
          <>When our team delivers, you have {LEGAL.autoApproveDays} days to check the work and ask for a fix. After that it is approved automatically.</>,
        ]}
      />
    ),
  },
  {
    id: 'agencies',
    title: 'Agency accounts',
    body: (
      <List
        items={[
          'Agencies and resellers can apply for an agency account. We decide whether to approve it, and may suspend or end it if these terms are broken or the account is misused.',
          'The agency owner is responsible for everyone they invite and for every order the team places. Owners and managers can see and act on all of the agency’s orders; members can open only their own.',
          'A person can be on one agency team at a time. Orders placed while on a team belong to the agency and stay with it if the person leaves.',
          'Volume pricing is a discount we offer approved agencies on top of any coupon. We set and may change the tiers and rates at any time; a change never affects an order already placed. Publishers still earn their full price.',
          'You may resell our services to your own clients and send them reports under your own brand. You are responsible for what you tell your clients and for your agreements with them. Anyone with a shared report link can open it, so share it only with your client.',
          'You must not invite people without their permission, use an agency account to get around a suspension, or present reports in a misleading way.',
        ]}
      />
    ),
  },
  {
    id: 'referrals',
    title: 'Referral program',
    body: (
      <List
        items={[
          'You can invite people with your personal referral link. When someone signs up with it and their first paid order is completed, you earn the reward shown on your Refer a friend page, added to your balance by our team.',
          'One reward per person you refer. Referring yourself, creating extra accounts, or misleading people (for example with spam or fake offers) doesn’t count, and we may cancel such referrals and rewards.',
          'We may change the reward or end the program at any time; rewards already earned are kept.',
        ]}
      />
    ),
  },
  {
    id: 'payments',
    title: 'Prices and payments',
    body: (
      <List
        items={[
          'Prices are in US dollars. Your bank may charge its own fees for currency conversion.',
          'Payments are processed by Stripe. We never see or store your full card number.',
          'When you pay, the money is not sent to the seller straight away. It is held until the order is complete, and refunded to you if the order is cancelled or a dispute is decided in your favour.',
          'You receive a receipt by email for every payment. Prices on listings may change, but never for an order you have already paid for.',
          'Where sales tax or VAT applies, it is shown before you pay.',
          'Keep payments for orders on the platform. Paying a seller outside the site removes your refund and dispute protection, and breaks these terms.',
        ]}
      />
    ),
  },
  {
    id: 'content',
    title: 'Content and link rules',
    body: (
      <>
        <P>Buyers are responsible for the content, links and anchor text they supply, and confirm they have the right to publish them. You must not order content that:</P>
        <List
          items={[
            'is illegal where it is published or read, or promotes illegal goods or services;',
            'infringes anyone’s copyright, trademark or other rights, or copies other people’s work;',
            'is sexually explicit, hateful, harassing, violent or defamatory;',
            'contains malware, phishing, or links to sites that do;',
            'makes false or misleading claims, especially about health, medicine or money;',
            'promotes gambling, betting, casinos or CBD products where they are illegal for the reader, the buyer or the publisher, or promotes prescription medicines.',
          ]}
        />
        <P>
          Some listings accept sensitive topics such as crypto, casino, betting or CBD. Those orders are only allowed where the topic is legal for both the buyer and the seller,
          and the content must not offer investment advice or promise returns. We may remove content or cancel and refund orders that break these rules.
        </P>
        <P>
          A publisher may charge an extra price for a sensitive topic; it is shown on the listing and added when you choose the topic on the order form.
          Choose it whenever your article is about that topic. We check pasted articles automatically for length, links, keyword stuffing, topics, signs of
          machine-written text and copies of articles already sent through the marketplace. These checks only warn: they never reject an order on their own.
          Our team reviews flagged articles and may ask you to change one, or cancel the order (with a refund of anything paid) if it breaks these rules.
        </P>
      </>
    ),
  },
  {
    id: 'sponsored',
    title: 'Sponsored links and search engines',
    body: (
      <>
        <P>
          Guest posts on {BRAND.name} are paid placements. Publishers may label them as sponsored or add attributes such as <code>rel=&quot;sponsored&quot;</code>
          {' '}where the listing says so, and must follow the advertising-disclosure laws that apply to them.
        </P>
        <P>
          Search engines have their own rules about paid links. You decide whether and how to use guest posts, and you accept that a search engine may ignore
          or penalise links. We are not responsible for changes in rankings or traffic.
        </P>
      </>
    ),
  },
  {
    id: 'messages',
    title: 'Messages and reviews',
    body: (
      <List
        items={[
          'Use the site’s messages to talk about orders. Don’t use them for spam, or to move orders or payments off the platform.',
          'To keep the marketplace safe and to settle disputes, our support team can read conversations between buyers and sellers.',
          'After an order is complete, the buyer can leave one honest review. Fake reviews, paid reviews and reviews in exchange for refunds are not allowed.',
          'Sellers can reply to reviews in public. Buyers and sellers can report a review or reply; our team may hide what is abusive, fake or off-topic, and tells both sides why. Honest criticism stays.',
        ]}
      />
    ),
  },
  {
    id: 'fees',
    title: 'Our fees',
    body: (
      <P>
        Buyers pay the price shown on the listing; we don&rsquo;t add a hidden buyer fee. If we ever add a service fee, it will be shown before you pay.
        We earn a commission from each completed sale, which sellers agree to in the <A href="/seller-terms">Seller &amp; Payout Terms</A>.
      </P>
    ),
  },
  {
    id: 'refunds',
    title: 'Cancellations, refunds and disputes',
    body: (
      <P>
        When you can cancel, what is refunded and how disputes are decided is set out in our <A href="/refund-policy">Refund &amp; Cancellation Policy</A>.
        If something goes wrong, please contact us before you ask your bank for a chargeback, so we can fix it faster.
      </P>
    ),
  },
  {
    id: 'ip',
    title: 'Intellectual property',
    body: (
      <List
        items={[
          `The ${BRAND.name} site, name, logo and software belong to us. You may not copy, scrape or resell them.`,
          'You keep ownership of the content you supply. You give the seller permission to publish it on the ordered website, and you give us permission to store and show it as needed to run the order.',
          'Where a seller writes the article, the buyer may use it as part of the order once the order is paid.',
        ]}
      />
    ),
  },
  {
    id: 'not-allowed',
    title: 'What you must not do',
    body: (
      <List
        items={[
          'break the law, or these terms, using the site;',
          'give false information, impersonate someone, or open accounts to get around a suspension;',
          'scrape the site, overload it, probe it for weaknesses, or get around its security or rate limits;',
          'avoid our fees by arranging orders or payments outside the platform with someone you met here;',
          'file chargebacks for orders that were delivered as described, or abuse refunds.',
        ]}
      />
    ),
  },
  {
    id: 'termination',
    title: 'Suspension and closing your account',
    body: (
      <>
        <P>
          You can close your account at any time by contacting us; open orders must be finished or cancelled first. We may suspend or close an account,
          or remove a listing, if it breaks these terms, if we suspect fraud, or if the law or our payment provider requires it. Where we can, we will
          tell you why.
        </P>
        <P>Paid orders that are still open when an account is closed are completed or refunded under our Refund Policy.</P>
      </>
    ),
  },
  {
    id: 'disclaimers',
    title: 'Disclaimers',
    body: (
      <P>
        We work hard to keep the site accurate and available, but we provide it &ldquo;as is&rdquo;. We don&rsquo;t guarantee that it will always be available or
        error-free, that listing metrics are exact, or that a seller will keep a website online. Nothing in these terms limits rights you have under consumer
        law that cannot be limited.
      </P>
    ),
  },
  {
    id: 'liability',
    title: 'Limitation of liability',
    body: (
      <P>
        As far as the law allows, we are not liable for indirect or consequential losses, such as lost profits, lost rankings or lost data. Our total
        liability to you for any claim is limited to the amount you paid us, or that we paid you, for the order the claim is about, or if there is no
        order, the fees you paid us in the 12 months before the claim. We do not exclude liability for fraud, or for anything else that cannot be
        excluded by law.
      </P>
    ),
  },
  {
    id: 'indemnity',
    title: 'Your responsibility for claims',
    body: (
      <P>
        If someone makes a claim against us because of content you supplied, a website you listed, or your breach of these terms or the law, you agree to
        cover our reasonable costs of dealing with it.
      </P>
    ),
  },
  {
    id: 'law',
    title: 'Governing law',
    body: (
      <P>
        {LEGAL.governingLaw
          ? <>These terms are governed by the laws of {LEGAL.governingLaw}, and its courts can decide disputes about them.</>
          : <>These terms are governed by the laws of the country where {us} is registered, and its courts can decide disputes about them.</>}
        {' '}If you are a consumer, you also keep the protection of the laws of the country you live in. Before going to court, please contact us so we
        can try to settle the issue.
      </P>
    ),
  },
  {
    id: 'changes',
    title: 'Changes to these terms',
    body: (
      <P>
        We may update these terms as the site changes. We will show the new date at the top of this page and, for important changes, tell account holders
        by email or in the app at least 14 days before they apply. Orders already placed stay under the terms that applied when they were placed.
      </P>
    ),
  },
  {
    id: 'contact',
    title: 'Contact',
    body: (
      <P>
        {us}{LEGAL.address.length ? `, ${LEGAL.address.join(', ')}` : ''}. Email <Mail />.
      </P>
    ),
  },
];

export default function Page() {
  return (
    <LegalPage
      path="/terms"
      title="Terms of Service"
      intro={`The rules for buying and selling on ${BRAND.name}, written to be read. Please take a few minutes to go through them.`}
      sections={sections}
    />
  );
}
