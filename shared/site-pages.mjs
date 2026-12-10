// The text pages edited on the admin's Pages tab (How it works, Privacy policy): where each one is published and
// the text it starts with. Each page is a title, an intro and sections of a heading and text; in the text a blank
// line starts a new paragraph and lines that start with "- " make a list. Pure data: no imports, so
// site-content.mjs (the normalizer) and site-render.mjs (the pages) can both use it.

export const INFO_PAGES = [
  { key: "how_it_works", file: "how-it-works.html", label: "How it works" },
  { key: "privacy", file: "privacy.html", label: "Privacy policy" }
];

export const DEFAULT_PAGES = {
  how_it_works: {
    title: "How It Works",
    intro: "What happens between sending a request and getting your unit back.",
    sections: [
      {
        heading: "1. Send a request",
        body: "Fill in the request form with the make and model, what the unit is doing (or not doing), and any work done on it before.\n\n" +
          "Photos help. Once I reply, send a few pictures back by email: the front, the back, and anything broken or missing."
      },
      {
        heading: "2. I reply",
        body: "I look over the details and reply by email: whether it is something I can take on, any questions I have, and how to get the unit to me."
      },
      {
        heading: "3. Getting the unit to me",
        body: "Ship it with a tracked, insured service (see the packing tips below), or, if you are nearby, we can arrange a drop-off."
      },
      {
        heading: "4. Evaluation",
        body: "Every restoration starts with a bench evaluation for a fixed fee. I test the unit, find out what it needs, and send you a quote before any work begins. I confirm the fee when I reply to your request.\n\n" +
          "If you go ahead, the evaluation fee is credited toward the restoration."
      },
      {
        heading: "5. Restoration",
        body: "Once you approve the quote, I do the work. How long it takes depends on the unit, on parts, and on how many units are ahead of yours; I give you an estimate with the quote.\n\n" +
          "If I find something the quote did not cover, I check with you before doing it."
      },
      {
        heading: "6. Getting it back",
        body: "When the work is done and the unit has been tested, I send you the final invoice. Then it is packed carefully and shipped back to you, or you can pick it up."
      },
      {
        heading: "Packing a unit for shipping",
        body: "- Double box it: the unit in a box with at least 2 to 3 inches of padding on every side, inside a second, larger box.\n" +
          "- Use foam or tightly packed bubble wrap. Loose packing peanuts settle in transit and let the unit move.\n" +
          "- Tube equipment: take the tubes out, wrap each one, mark where it goes, and pack them in the same box.\n" +
          "- Protect the front panel, knobs, glass dial covers and wooden cabinets from scratches and knocks.\n" +
          "- Put a note inside with your name, email address and the model.\n" +
          "- Insure the package for the unit's value and send me the tracking number."
      }
    ]
  },
  privacy: {
    title: "Privacy Policy",
    intro: "What this site collects and what happens to it. Last updated December 9, 2026.",
    sections: [
      {
        heading: "What I collect",
        body: "Only what you send me. The request form asks for your name, email address, location, the unit's model and a description, and, if you choose, a phone number. When you email me, about a request or a shop item, I receive your email address and what you write."
      },
      {
        heading: "How it is used",
        body: "To reply to you, to quote and carry out the work, to arrange shipping or a drop-off, and to keep a record of the job. I do not sell your details, share them for marketing, or add you to a mailing list. A shipping carrier gets your name and address when I send something to you."
      },
      {
        heading: "Services that handle it",
        body: "- The request form is delivered by Formspree, which passes your request on to my email.\n" +
          "- The site is hosted by Cloudflare.\n" +
          "- Shop purchases are paid through PayPal. I never see or store your card details."
      },
      {
        heading: "Visitor statistics and cookies",
        body: "The site counts visits with Cloudflare Web Analytics. It does not use cookies, does not follow you to other sites, and does not collect personal information: it records things like which pages are viewed, the site that linked to this one, and the country.\n\n" +
          "This site sets no cookies of its own. Cloudflare, which hosts it, may set a strictly necessary security cookie to tell people from automated traffic."
      },
      {
        heading: "How long I keep it",
        body: "Requests and emails are kept while they are useful for the job and for my records. Ask, and I will delete your details, apart from what I have to keep as a record of a sale."
      },
      {
        heading: "Your choices",
        body: "Email me to see, correct or delete the information I have about you. If this policy changes, the new version will be on this page with a new date."
      }
    ]
  }
};
