# Current traditions entries

Generated from `frontend/src/config/traditions.js` by `npm run traditions:export` — do not edit by hand.
Attach this file to every research batch: for each community it gives the entry to review and the other text the site shows about it.

20 communities: Kikuyu, Luo, Luhya, Kalenjin, Kamba, Kisii, Meru, Mijikenda, Taita, Swahili, Somali, Borana, Maasai, Samburu, Turkana, Rendille, Teso, Pokot, Kuria, Kenyan Asian.

## Kikuyu (Agĩkũyũ)

- Slug: `kikuyu` · region: Central · depth: full
- Language: Kikuyu / Gĩkũyũ (`ki`)
- Index summary: “A series of visits and gifts that end in ngurario, the rite that seals the marriage for good.”
- Photo caption: “A Kikuyu marriage ceremony, with both families gathered”

```json
{
  "slug": "kikuyu",
  "name": "Kikuyu",
  "people": "Agĩkũyũ",
  "region": "Central",
  "language": "ki",
  "depth": "full",
  "summary": "A series of visits and gifts that end in ngurario, the rite that seals the marriage for good.",
  "stages": [
    {
      "key": "kikuyu:kumenya-mucii",
      "name": "Kumenya mũciĩ",
      "meaning": "Getting to know the bride’s home",
      "points": [
        "The groom’s side visits to declare their intentions — no negotiating yet",
        "They bring njohi ya njũrio, “beer for asking”",
        "Elders may speak of the bride as a “sheep” they hope to bring home",
        "Both families check the clans (mũhĩrĩga) may intermarry"
      ],
      "event": {
        "invitees": "families",
        "hostedAt": "bride_home",
        "bring": [
          "Njohi ya njũrio or gifts for the bride’s family"
        ]
      }
    },
    {
      "key": "kikuyu:kuhanda-ithigi",
      "name": "Kũhanda ithigi",
      "meaning": "“Planting the branch”: the bride is spoken for",
      "points": [
        "Marks that the woman is now formally engaged",
        "Often a young ram and ewe (mwati na harika) are given",
        "Some families hold it on the same day as kumenya mũciĩ"
      ],
      "event": {
        "invitees": "families",
        "hostedAt": "bride_home"
      }
    },
    {
      "key": "kikuyu:ruracio",
      "name": "Ruracio",
      "meaning": "Bride-wealth negotiation and payment",
      "points": [
        "Led by a committee of respected elders (athuri) with a spokesperson on each side",
        "Valued in livestock — often what the bride’s father paid for her mother — and today usually converted to cash",
        "May be paid in instalments; the bride is asked to accept the gifts before they are taken"
      ],
      "event": {
        "invitees": "families",
        "hostedAt": "bride_home",
        "bring": [
          "Bride-wealth contributions agreed by the elders"
        ]
      }
    },
    {
      "key": "kikuyu:itara",
      "name": "Itara",
      "meaning": "The bride’s family visits the groom’s home",
      "points": [
        "The bride’s mother hands her over to her mother-in-law, who shows her around her new home"
      ],
      "event": {
        "invitees": "families",
        "hostedAt": "groom_home"
      }
    },
    {
      "key": "kikuyu:ngurario",
      "name": "Ngurario",
      "meaning": "The final rite that seals the marriage",
      "points": [
        "Gũtinia kiande: the groom cuts the shoulder of the ram while the bride holds it — his pledge to care for her",
        "Kũrĩa matũ: the couple eat the ears, a promise to always listen to each other",
        "Sharing ũcũrũ (porridge) and drinking from one vessel",
        "An unblemished, single-coloured ram is central; muratina is served",
        "Through ngurario the bride gains the respected rank of nyakinyua"
      ],
      "event": {
        "invitees": "all",
        "dressCode": "Traditional attire welcome"
      }
    }
  ],
  "goodToKnow": [
    "Many couples now hold the church wedding between ruracio and ngurario.",
    "Expect a game where the groom must pick out his bride from women covered in lessos.",
    "Clearing the bride wealth is a matter of family honour, even if it takes years."
  ],
  "sources": [
    {
      "label": "Kenyans.co.ke — Ruracio steps (with the Kikuyu Council of Elders)",
      "url": "https://www.kenyans.co.ke/news/68388-ruracio-steps-complete-guide-kikuyu-dowry-processes"
    },
    {
      "label": "Harusi Hub — Ngurario explained",
      "url": "https://blog.harusihub.com/post/ngurario-kikuyu-wedding-ceremony/"
    }
  ]
}
```

## Luo (Joluo)

- Slug: `luo` · region: Nyanza · depth: full
- Language: Luo / Dholuo (`luo`)
- Index summary: “From the go-between’s first approach to ayie, the mother’s consent, and nyombo, the cattle bride wealth.”
- Photo caption: “A Luo marriage ceremony, with both families gathered”

```json
{
  "slug": "luo",
  "name": "Luo",
  "people": "Joluo",
  "region": "Nyanza",
  "language": "luo",
  "depth": "full",
  "summary": "From the go-between’s first approach to ayie, the mother’s consent, and nyombo, the cattle bride wealth.",
  "stages": [
    {
      "key": "luo:jagam",
      "name": "Jagam",
      "meaning": "The go-between",
      "points": [
        "An uncle or respected elder makes the first approach to the woman’s family",
        "Arriving without a jagam to speak for you is seen as presumptuous"
      ],
      "event": {
        "invitees": "elders",
        "hostedAt": "bride_home"
      }
    },
    {
      "key": "luo:ngeyo-dala",
      "name": "Ng’eyo dala",
      "meaning": "Knowing the home",
      "points": [
        "An informal visit by the groom and a few relatives to meet her parents",
        "A modest gift such as sugar, tea or bread"
      ],
      "event": {
        "invitees": "families",
        "hostedAt": "bride_home",
        "bring": [
          "A modest gift such as sugar, tea or bread"
        ]
      }
    },
    {
      "key": "luo:ayie",
      "name": "Ayie",
      "meaning": "The mother’s consent",
      "points": [
        "The bride’s mother formally accepts the union — without her yes it does not go ahead",
        "Envelopes for named relatives, a whole fried chicken with a knife, kuon (ugali) and greens; a sheep may be slaughtered"
      ],
      "event": {
        "invitees": "families",
        "hostedAt": "bride_home",
        "bring": [
          "Envelopes for the named relatives"
        ]
      }
    },
    {
      "key": "luo:nyombo",
      "name": "Nyombo (keny)",
      "meaning": "The cattle bride wealth",
      "points": [
        "Cattle and goats, now often with or as cash, handed to the bride’s father, uncles and brothers",
        "An older sister’s nyombo comes before a younger sister’s"
      ],
      "event": {
        "invitees": "families",
        "hostedAt": "bride_home"
      }
    },
    {
      "key": "luo:meko",
      "name": "Meko",
      "meaning": "Taking the bride to her new home",
      "points": [
        "A staged “capture” with wrestling (amen) between the young men of both sides",
        "The bride’s reluctance is expected; a genuine refusal is respected"
      ],
      "event": {
        "invitees": "all",
        "hostedAt": "bride_home"
      }
    },
    {
      "key": "luo:riso",
      "name": "Riso",
      "meaning": "Identifying the bride",
      "points": [
        "The groom picks his bride out from among her sisters and cousins — a wrong pick may cost a small fine"
      ],
      "event": false
    }
  ],
  "goodToKnow": [
    "Marrying within the same clan is not allowed.",
    "The steps happen in order — none can be skipped.",
    "Fish on the menu and ohangla or benga music are expected; dress well as a guest.",
    "Traditionally, if nyombo was never paid, a wife could not be buried at her husband’s home."
  ],
  "sources": [
    {
      "label": "Harusi Hub — Luo wedding traditions",
      "url": "https://blog.harusihub.com/post/luo-wedding-traditions/"
    },
    {
      "label": "Lugha Yangu — Traditional Luo marriage process",
      "url": "https://lughayangu.com/post/traditional-luo-marriage-process"
    }
  ]
}
```

## Luhya (Abaluyia)

- Slug: `luhya` · region: Western · depth: full
- Language: Luhya / Oluluhya (`luy`)
- Index summary: “Khuchukhira introduces the families, eng’anana sets the bride wealth — which is deliberately never paid in full.”
- Photo caption: “A Luhya marriage ceremony, with both families gathered”

```json
{
  "slug": "luhya",
  "name": "Luhya",
  "people": "Abaluyia",
  "region": "Western",
  "language": "luy",
  "depth": "full",
  "summary": "Khuchukhira introduces the families, eng’anana sets the bride wealth — which is deliberately never paid in full.",
  "stages": [
    {
      "key": "luhya:courtship",
      "name": "Courtship",
      "meaning": "A family affair",
      "points": [
        "The young man’s mother, aunts and sisters help find and approach a suitable family"
      ],
      "event": false
    },
    {
      "key": "luhya:khuchukhira",
      "name": "Khuchukhira",
      "meaning": "The formal introduction",
      "points": [
        "The groom’s delegation states its intentions and sets a date for negotiations",
        "A spokesman talks; the groom stays silent",
        "Small goodwill gifts: household items, food, drinks"
      ],
      "event": {
        "invitees": "families",
        "hostedAt": "bride_home",
        "bring": [
          "Small goodwill gifts: household items, food or drinks"
        ]
      }
    },
    {
      "key": "luhya:enganana",
      "name": "Eng’anana",
      "meaning": "Bride-wealth negotiation",
      "points": [
        "Elders agree the bride wealth — commonly 13 to 20 cattle depending on the sub-tribe",
        "Among the Bukusu: cattle, goats, blankets and sheets, an overcoat for the father and gifts for the mother, plus cash",
        "The mother’s portion is paid in full, up front"
      ],
      "event": {
        "invitees": "elders",
        "hostedAt": "bride_home"
      }
    },
    {
      "key": "luhya:khuyaana",
      "name": "Khuyaana",
      "meaning": "The pre-wedding blessing at the bride’s home",
      "points": [
        "Seclusion of the bride, dancing and feasting; the groom must identify her among women covered in lessos"
      ],
      "event": {
        "invitees": "all",
        "hostedAt": "bride_home"
      }
    },
    {
      "key": "luhya:shiserero",
      "name": "Shiserero",
      "meaning": "The wedding day",
      "points": [
        "The bride leaves her father’s home, carried so she does not touch the ground",
        "Lessos are spread along her path at the groom’s home; the groom’s aunts receive a token at the gate",
        "Isukuti drums lead the celebration"
      ],
      "event": {
        "invitees": "all"
      }
    }
  ],
  "goodToKnow": [
    "Bride wealth is left partly unpaid on purpose — it keeps the two families bound together.",
    "A son-in-law and mother-in-law traditionally avoid each other: no handshakes, no sitting together.",
    "In-laws who have not paid bride wealth are not served chicken at a Luhya feast."
  ],
  "sources": [
    {
      "label": "Harusi Hub — Luhya wedding traditions",
      "url": "https://blog.harusihub.com/post/luhya-wedding-traditions/"
    },
    {
      "label": "Tuko — Luhya marriage and dowry negotiations",
      "url": "https://www.tuko.co.ke/406415-luhya-marriage-dowry-negotiations-code-conduct-bizarre-beliefs.html"
    }
  ]
}
```

## Kalenjin (Kipsigis, Nandi, Keiyo, Tugen, Marakwet and others)

- Slug: `kalenjin` · region: Rift Valley · depth: full
- Language: Kalenjin / Kalenjin (`kln`)
- Index summary: “Koito brings the families together; ratet, the grass-tying, binds the couple.”
- Photo caption: “A Kalenjin marriage ceremony, with both families gathered”

```json
{
  "slug": "kalenjin",
  "name": "Kalenjin",
  "people": "Kipsigis, Nandi, Keiyo, Tugen, Marakwet and others",
  "region": "Rift Valley",
  "language": "kln",
  "depth": "full",
  "summary": "Koito brings the families together; ratet, the grass-tying, binds the couple.",
  "stages": [
    {
      "key": "kalenjin:kaayaaet-ap-koito",
      "name": "Kaayaaet’ap koito",
      "meaning": "The proposal",
      "points": [
        "The groom’s father visits the bride’s father, traditionally in ceremonial dress"
      ],
      "event": {
        "invitees": "elders",
        "hostedAt": "bride_home",
        "dressCode": "Ceremonial dress for the elders"
      }
    },
    {
      "key": "kalenjin:koito",
      "name": "Koito",
      "meaning": "Engagement and bride-wealth agreement",
      "points": [
        "Elders, uncles and close relatives of both families meet; the groom sits quietly",
        "Livestock and a cash component are agreed; food and drink are shared",
        "Before it, the bride’s family may inspect the cattle on offer (suet ap toga)"
      ],
      "event": {
        "invitees": "families",
        "hostedAt": "bride_home"
      }
    },
    {
      "key": "kalenjin:ratet",
      "name": "Ratet",
      "meaning": "The grass-tying",
      "points": [
        "A private rite: an elder ties fresh green grass (sereetyoot) and bracelets on the couple",
        "Mursik (fermented milk) and ugali are shared"
      ],
      "event": {
        "invitees": "private"
      }
    },
    {
      "key": "kalenjin:keeteitei-koroseek",
      "name": "Keeteitei koroseek",
      "meaning": "Burning the sacred wands",
      "points": [
        "A small rite for immediate family"
      ],
      "event": {
        "invitees": "private"
      }
    },
    {
      "key": "kalenjin:tunisiet",
      "name": "Tunisiet",
      "meaning": "The public wedding feast",
      "points": [
        "The whole community celebrates"
      ],
      "event": {
        "invitees": "all"
      }
    }
  ],
  "goodToKnow": [
    "Sub-groups such as the Kipsigis, Nandi and Pokot each have their own variations."
  ],
  "sources": [
    {
      "label": "Harusi Hub — Kalenjin wedding traditions",
      "url": "https://blog.harusihub.com/post/kalenjin-wedding-traditions/"
    },
    {
      "label": "University of Nairobi repository — Koito as drama",
      "url": "https://erepository.uonbi.ac.ke/bitstreams/3b04082b-810c-48db-990b-d32c0759eebe/download"
    }
  ]
}
```

## Kamba (Akamba)

- Slug: `kamba` · region: Eastern · depth: full
- Language: Kamba / Kikamba (`kam`)
- Index summary: “Ntheo, the goat ceremony, is the step that makes the marriage valid; ngasya, the bride wealth, follows over time.”
- Photo caption: “A Kamba marriage ceremony, with both families gathered”

```json
{
  "slug": "kamba",
  "name": "Kamba",
  "people": "Akamba",
  "region": "Eastern",
  "language": "kam",
  "depth": "full",
  "summary": "Ntheo, the goat ceremony, is the step that makes the marriage valid; ngasya, the bride wealth, follows over time.",
  "stages": [
    {
      "key": "kamba:first-visit",
      "name": "The first visit",
      "meaning": "Testing the waters",
      "points": [
        "The suitor’s father or a senior relative visits with a modest gift"
      ],
      "event": {
        "invitees": "elders",
        "hostedAt": "bride_home",
        "bring": [
          "A modest gift"
        ]
      }
    },
    {
      "key": "kamba:ntheo",
      "name": "Ntheo",
      "meaning": "The engagement oath",
      "points": [
        "At least three goats — always an odd number, with an uncastrated he-goat (kathenge)",
        "Goats must be of good condition and a single colour, without spots",
        "Once ntheo is done, the marriage is considered valid under custom"
      ],
      "event": {
        "invitees": "families",
        "hostedAt": "bride_home",
        "bring": [
          "The ntheo goats"
        ]
      }
    },
    {
      "key": "kamba:ngasya",
      "name": "Ngasya",
      "meaning": "The bride wealth",
      "points": [
        "Traditionally 48 goats (ntheo goats count towards it), honey, blankets, bulls and cash",
        "Paid over months, years or decades — never all at once"
      ],
      "event": {
        "invitees": "families",
        "hostedAt": "bride_home"
      }
    },
    {
      "key": "kamba:kulatya-isanduku",
      "name": "Kulatya isanduku",
      "meaning": "“Tasting the suitcase”",
      "points": [
        "The groom brings a suitcase of clothes, shoes and gifts for the bride"
      ],
      "event": {
        "invitees": "families",
        "hostedAt": "bride_home",
        "bring": [
          "The suitcase of gifts for the bride"
        ]
      }
    },
    {
      "key": "kamba:mathaa",
      "name": "Mathaa",
      "meaning": "Preparing the bride",
      "points": [
        "Senior women of both families counsel the bride"
      ],
      "event": {
        "invitees": "women",
        "hostedAt": "bride_home"
      }
    },
    {
      "key": "kamba:thasya-mukwa",
      "name": "Thasya mũkwa",
      "meaning": "The bride’s procession",
      "points": [
        "Her maternal uncles escort her; lessos are spread on the ground; women sing maio"
      ],
      "event": {
        "invitees": "all",
        "hostedAt": "bride_home",
        "bring": [
          "Lessos to spread on the path"
        ]
      }
    },
    {
      "key": "kamba:ilute",
      "name": "Ilute",
      "meaning": "The grand celebration",
      "points": [
        "A bull is slaughtered and the bride is showered with gifts"
      ],
      "event": {
        "invitees": "all",
        "hostedAt": "groom_home",
        "bring": [
          "Gifts for the bride"
        ]
      }
    }
  ],
  "goodToKnow": [
    "Partners from the same clan cannot marry.",
    "The morning after, the new bride traditionally sweeps the house at dawn."
  ],
  "sources": [
    {
      "label": "Harusi Hub — Kamba wedding traditions",
      "url": "https://blog.harusihub.com/post/kamba-wedding-traditions/"
    },
    {
      "label": "AfricanLII — Essentials of Akamba customary marriage",
      "url": "https://africanlii.org/articles/2019-02-22/kenya-law/essentials-of-akamba-customary-marriage"
    }
  ]
}
```

## Kisii (Abagusii)

- Slug: `kisii` · region: Nyanza · depth: full
- Language: Kisii / Ekegusii (`guz`)
- Index summary: “Careful family enquiries and go-betweens, then ogotimia (bride wealth), egesagane and the ekeremo procession.”
- Photo caption: “A Kisii marriage ceremony, with both families gathered”

```json
{
  "slug": "kisii",
  "name": "Kisii",
  "people": "Abagusii",
  "region": "Nyanza",
  "language": "guz",
  "depth": "full",
  "summary": "Careful family enquiries and go-betweens, then ogotimia (bride wealth), egesagane and the ekeremo procession.",
  "stages": [
    {
      "key": "kisii:endoti",
      "name": "Endoti",
      "meaning": "The family investigation",
      "points": [
        "Elders and trusted relatives look into the other family"
      ],
      "event": false
    },
    {
      "key": "kisii:esigani",
      "name": "Esigani",
      "meaning": "The go-betweens",
      "points": [
        "Respected intermediaries known to both families carry messages"
      ],
      "event": false
    },
    {
      "key": "kisii:ekeri-boko",
      "name": "Ekeri-boko",
      "meaning": "The first formal visit",
      "points": [
        "The groom’s father, uncles and the go-between meet the bride’s extended family"
      ],
      "event": {
        "invitees": "families",
        "hostedAt": "bride_home"
      }
    },
    {
      "key": "kisii:ogotimia",
      "name": "Ogotimia",
      "meaning": "Bride-wealth negotiation",
      "points": [
        "Elders (abagaka) agree cattle, goats and cash",
        "The bride’s father inspects and may reject cattle first (okomana chiombe)"
      ],
      "event": {
        "invitees": "elders",
        "hostedAt": "bride_home"
      }
    },
    {
      "key": "kisii:egesabo",
      "name": "Egesabo",
      "meaning": "The pre-wedding feast",
      "points": [
        "A goat is slaughtered for the groom’s young men"
      ],
      "event": {
        "invitees": "families",
        "hostedAt": "bride_home"
      }
    },
    {
      "key": "kisii:egesagane",
      "name": "Egesagane",
      "meaning": "The anointing",
      "points": [
        "A little girl anoints the groom with oil; the bride hands him his shield"
      ],
      "event": {
        "invitees": "all",
        "hostedAt": "bride_home"
      }
    },
    {
      "key": "kisii:ekeremo",
      "name": "Ekeremo",
      "meaning": "The wedding and procession",
      "points": [
        "The bride is carried by her maternal uncles; lessos are spread at the groom’s gate",
        "The couple walk without looking back or speaking"
      ],
      "event": {
        "invitees": "all",
        "hostedAt": "groom_home",
        "bring": [
          "Lessos to spread at the gate"
        ]
      }
    },
    {
      "key": "kisii:ogotimia-egetinge",
      "name": "Ogotimia egetinge",
      "meaning": "Anklets for the bride",
      "points": [
        "Elder women fit the bride’s anklets; she may receive a new name from her in-laws"
      ],
      "event": {
        "invitees": "women",
        "hostedAt": "groom_home"
      }
    }
  ],
  "goodToKnow": [
    "Respect (ogosika) and shame (chinsoni) rules govern in-laws: a son-in-law avoids his mother-in-law.",
    "Obokano (lyre) music is part of the celebration."
  ],
  "sources": [
    {
      "label": "Harusi Hub — Kisii wedding traditions",
      "url": "https://blog.harusihub.com/post/kisii-wedding-traditions/"
    }
  ]
}
```

## Meru (Ameru)

- Slug: `meru` · region: Eastern · depth: full
- Language: Meru / Kĩmĩĩrũ (`mer`)
- Index summary: “A standard bride wealth, the nthenge goat ceremony, and a wedding held at sunset.”
- Photo caption: “A Meru marriage ceremony, with both families gathered”

```json
{
  "slug": "meru",
  "name": "Meru",
  "people": "Ameru",
  "region": "Eastern",
  "language": "mer",
  "depth": "full",
  "summary": "A standard bride wealth, the nthenge goat ceremony, and a wedding held at sunset.",
  "stages": [
    {
      "key": "meru:nthaka",
      "name": "Nthaka",
      "meaning": "Courtship and enquiries",
      "points": [
        "Intermediaries check the other family’s reputation and character"
      ],
      "event": false
    },
    {
      "key": "meru:nthenge",
      "name": "Nthenge",
      "meaning": "The goat ceremony and bride wealth",
      "points": [
        "A pure indigenous Meru he-goat (nthenge ya miraa) with miraa",
        "A standard set rather than a haggled one: an ewe, honey, a bull, a heifer, she-goats and a ram — quality matters more than quantity",
        "Grain and gruel are brought by women from the groom’s village",
        "Further bride wealth (nteguri) is agreed and paid over many years"
      ],
      "event": {
        "invitees": "families",
        "hostedAt": "bride_home",
        "bring": [
          "The nthenge goat and miraa"
        ]
      }
    },
    {
      "key": "meru:sunset-union",
      "name": "The sunset union",
      "meaning": "The wedding",
      "points": [
        "Held at sunset; the groom builds a new house with banana leaves in place of a door",
        "The bride’s family gives the groom a three-legged stool, fly whisk and shield"
      ],
      "event": {
        "invitees": "all",
        "hostedAt": "groom_home"
      }
    }
  ],
  "goodToKnow": [
    "Many Ameru couples now pair nthenge with a church wedding."
  ],
  "sources": [
    {
      "label": "Harusi Hub — Meru wedding traditions",
      "url": "https://blog.harusihub.com/post/meru-wedding-traditions/"
    }
  ]
}
```

## Mijikenda (Giriama, Digo, Duruma, Rabai, Chonyi and others)

- Slug: `mijikenda` · region: Coast · depth: full
- Language: Giriama (Mijikenda) / Kigiryama (`nyf`)
- Index summary: “Family visits, kuhaswa (the bride-price agreement), farewell songs and blessings.”
- Photo caption: “A Mijikenda marriage ceremony, with both families gathered”

```json
{
  "slug": "mijikenda",
  "name": "Mijikenda",
  "people": "Giriama, Digo, Duruma, Rabai, Chonyi and others",
  "region": "Coast",
  "language": "nyf",
  "depth": "full",
  "summary": "Family visits, kuhaswa (the bride-price agreement), farewell songs and blessings.",
  "stages": [
    {
      "key": "mijikenda:first-family-visit",
      "name": "The first family visit",
      "meaning": "Opening the matter",
      "points": [
        "The groom’s parents visit with set ceremonial words"
      ],
      "event": {
        "invitees": "families",
        "hostedAt": "bride_home"
      }
    },
    {
      "key": "mijikenda:mautu-ni-tototo",
      "name": "Mautu ni tototo",
      "meaning": "The groom’s visit",
      "points": [
        "The groom meets the bride, her father and grandmother"
      ],
      "event": {
        "invitees": "families",
        "hostedAt": "bride_home"
      }
    },
    {
      "key": "mijikenda:kuhaswa",
      "name": "Kuhaswa",
      "meaning": "Bride-price agreement",
      "points": [
        "Traditionally a bull and palm wine (mnazi); today mostly cash"
      ],
      "event": {
        "invitees": "elders",
        "hostedAt": "bride_home"
      }
    },
    {
      "key": "mijikenda:farewell-songs",
      "name": "Farewell songs",
      "meaning": "The bride leaves",
      "points": [
        "Women sing to bless and mourn her departure"
      ],
      "event": {
        "invitees": "families",
        "hostedAt": "bride_home"
      }
    },
    {
      "key": "mijikenda:the-ceremony",
      "name": "The ceremony",
      "meaning": "Gifts and blessings",
      "points": [
        "The in-laws ask for set gifts (a blanket, a kanga for carrying a baby); elders bless with water"
      ],
      "event": {
        "invitees": "all",
        "bring": [
          "Gifts the in-laws ask for, such as a blanket or a kanga"
        ]
      }
    }
  ],
  "goodToKnow": [
    "Digo weddings are largely Islamic, with a nikah.",
    "Giriama women wear the hando; the bride is dressed by her somo (mentor)."
  ],
  "sources": [
    {
      "label": "Harusi Hub — Mijikenda wedding traditions",
      "url": "https://blog.harusihub.com/post/mijikenda-wedding-traditions/"
    }
  ]
}
```

## Taita (Wadawida)

- Slug: `taita` · region: Coast · depth: full
- Language: Taita / Kidawida (`dav`)
- Index summary: “Uncles lead everything, from the first enquiries to wupe, the negotiation, and the bride’s “capture”.”
- Photo caption: “A Taita marriage ceremony, with both families gathered”

```json
{
  "slug": "taita",
  "name": "Taita",
  "people": "Wadawida",
  "region": "Coast",
  "language": "dav",
  "depth": "full",
  "summary": "Uncles lead everything, from the first enquiries to wupe, the negotiation, and the bride’s “capture”.",
  "stages": [
    {
      "key": "taita:investigations",
      "name": "Investigations",
      "meaning": "The uncle looks into the family",
      "points": [
        "Marriage within one’s own clan (kichuku) is not allowed",
        "A go-between (mghosi) builds rapport; beads (chukange) on the arm signal a proposal"
      ],
      "event": false
    },
    {
      "key": "taita:dacha-roghua",
      "name": "Dacha roghua",
      "meaning": "The women’s visit",
      "points": [
        "The groom’s mother and aunts (anguo) visit with a basket (kidasi) of flour and treats"
      ],
      "event": {
        "invitees": "women",
        "hostedAt": "bride_home",
        "bring": [
          "A basket (kidasi) of flour and treats"
        ]
      }
    },
    {
      "key": "taita:setting-the-day",
      "name": "Setting the day",
      "meaning": "Agreeing when to negotiate",
      "points": [
        "Sugarcane brew (chofi) for the elders; if the groom comes, he neither drinks nor speaks"
      ],
      "event": {
        "invitees": "elders",
        "hostedAt": "bride_home"
      }
    },
    {
      "key": "taita:wupe",
      "name": "Wupe",
      "meaning": "The negotiation",
      "points": [
        "Uncles speak for both sides; parents take a back seat",
        "Bride wealth is often six cows and twelve goats, with blankets and shuka"
      ],
      "event": {
        "invitees": "elders",
        "hostedAt": "bride_home"
      }
    },
    {
      "key": "taita:sending-the-mahari",
      "name": "Sending the mahari",
      "meaning": "Paying the bride wealth",
      "points": [
        "It may come in parts; each part comes with the uncle’s brew for blessing (kutasa)"
      ],
      "event": {
        "invitees": "families",
        "hostedAt": "bride_home"
      }
    },
    {
      "key": "taita:kudukwa-kimwai",
      "name": "Kudukwa kimwai",
      "meaning": "The bride’s “capture” and wedding",
      "points": [
        "After seclusion, the groom’s family fetches her while the women sing at the gate"
      ],
      "event": {
        "invitees": "all"
      }
    },
    {
      "key": "taita:kurugha-munyango",
      "name": "Kurugha munyango",
      "meaning": "“Closing the door”",
      "points": [
        "Three days later the groom’s family reports that they have their wife; she receives gifts (kunosa mka)"
      ],
      "event": {
        "invitees": "families",
        "hostedAt": "groom_home",
        "bring": [
          "Gifts for the bride"
        ]
      }
    }
  ],
  "goodToKnow": [
    "Uncles are the official spokesmen at every step."
  ],
  "sources": [
    {
      "label": "Taita/Kidawida Dictionary — The marriage process in Taita",
      "url": "https://en.rattibha.com/thread/1569003864409645056"
    }
  ]
}
```

## Swahili (Waswahili of the coast)

- Slug: `swahili` · region: Coast · depth: full
- Language: Kiswahili / Kiswahili (`sw`)
- Index summary: “Kuposa, the formal proposal, to the nikah and the walima feast — often over a week or more.”
- Photo caption: “A Swahili marriage ceremony, with both families gathered”

```json
{
  "slug": "swahili",
  "name": "Swahili",
  "people": "Waswahili of the coast",
  "region": "Coast",
  "language": "sw",
  "depth": "full",
  "summary": "Kuposa, the formal proposal, to the nikah and the walima feast — often over a week or more.",
  "stages": [
    {
      "key": "swahili:kuposa",
      "name": "Kuposa",
      "meaning": "The formal proposal",
      "points": [
        "An uncle or elder leads; parents keep a low profile",
        "Dates (tende) and money are brought"
      ],
      "event": {
        "invitees": "families",
        "hostedAt": "bride_home",
        "bring": [
          "Dates (tende)"
        ]
      }
    },
    {
      "key": "swahili:kisomo",
      "name": "Kisomo",
      "meaning": "Quran recitation for the couple",
      "points": [
        "At the bride’s home, led by an imam"
      ],
      "event": {
        "invitees": "families",
        "hostedAt": "bride_home",
        "dressCode": "Modest dress"
      }
    },
    {
      "key": "swahili:kupeana-mikono",
      "name": "Kupeana mikono",
      "meaning": "Engagement and mahari",
      "points": [
        "Families exchange gifts and agree the mahr — a gift to the bride herself"
      ],
      "event": {
        "invitees": "families",
        "hostedAt": "bride_home"
      }
    },
    {
      "key": "swahili:usiku-wa-henna",
      "name": "Usiku wa henna, kupamba",
      "meaning": "Women’s celebrations",
      "points": [
        "Henna night and kupamba, where the bride is displayed in her finery — women only"
      ],
      "event": {
        "invitees": "women",
        "hostedAt": "bride_home"
      }
    },
    {
      "key": "swahili:nikah",
      "name": "Nikah",
      "meaning": "The marriage contract",
      "points": [
        "An imam, the groom, the bride’s guardian (wali) and witnesses; halwa and kahawa"
      ],
      "event": {
        "invitees": "families",
        "hostedAt": "venue",
        "dressCode": "Modest dress"
      }
    },
    {
      "key": "swahili:walima",
      "name": "Kushika mlango, walima",
      "meaning": "Send-off and feast",
      "points": [
        "In Mombasa the bride’s relatives may block the door until the groom pays",
        "The walima feast is open to the whole community"
      ],
      "event": {
        "invitees": "all",
        "hostedAt": "venue"
      }
    }
  ],
  "goodToKnow": [
    "“Haraka haraka haina baraka” — haste brings no blessing.",
    "Dress modestly for a nikah at a mosque; non-Muslim guests are welcome at the walima."
  ],
  "sources": [
    {
      "label": "Harusi Hub — Swahili coastal wedding traditions",
      "url": "https://blog.harusihub.com/post/swahili-coastal-wedding-traditions/"
    }
  ]
}
```

## Somali (Somali Kenyans)

- Slug: `somali` · region: North & North-Eastern · depth: full
- Language: Somali / Af-Soomaali (`so`)
- Index summary: “A marriage between two clans: soo doonis, the gifts, the nikaah, the aroos and the xeedho.”
- Photo caption: “A Somali marriage ceremony, with both families gathered”

```json
{
  "slug": "somali",
  "name": "Somali",
  "people": "Somali Kenyans",
  "region": "North & North-Eastern",
  "language": "so",
  "depth": "full",
  "summary": "A marriage between two clans: soo doonis, the gifts, the nikaah, the aroos and the xeedho.",
  "stages": [
    {
      "key": "somali:soo-doonis",
      "name": "Soo doonis",
      "meaning": "The formal proposal",
      "points": [
        "A paternal uncle or clan elder visits; lineage and character are discussed over shaah"
      ],
      "event": {
        "invitees": "elders",
        "hostedAt": "bride_home"
      }
    },
    {
      "key": "somali:gabaati",
      "name": "Gabaati, yarad and meher",
      "meaning": "The gifts",
      "points": [
        "Gabaati to the bride’s family (traditionally a young camel, now often cash)",
        "Yarad to the wider family; meher to the bride herself — required before the wedding"
      ],
      "event": {
        "invitees": "families",
        "hostedAt": "bride_home"
      }
    },
    {
      "key": "somali:nikaah",
      "name": "Nikaah",
      "meaning": "The Islamic marriage contract",
      "points": [
        "An imam, the bride’s guardian (wali), the groom and witnesses"
      ],
      "event": {
        "invitees": "families",
        "hostedAt": "venue",
        "dressCode": "Modest dress"
      }
    },
    {
      "key": "somali:aroos",
      "name": "Aroos",
      "meaning": "The wedding celebration",
      "points": [
        "Buraanbur poetry, dhaanto dance and a generous feast; a women-only henna night beforehand"
      ],
      "event": {
        "invitees": "all",
        "hostedAt": "venue",
        "dressCode": "Festive and formal"
      }
    },
    {
      "key": "somali:toddobobax",
      "name": "Toddobobax",
      "meaning": "The seventh day",
      "points": [
        "The couple emerge from a week’s seclusion"
      ],
      "event": {
        "invitees": "families",
        "hostedAt": "groom_home"
      }
    },
    {
      "key": "somali:xeedho-fur",
      "name": "Xeedho-fur",
      "meaning": "Opening the xeedho",
      "points": [
        "The groom’s family carefully unwraps a gift container of preserved meat prepared by the bride’s family"
      ],
      "event": {
        "invitees": "families",
        "hostedAt": "groom_home"
      }
    }
  ],
  "goodToKnow": [
    "Dress modestly for the nikaah; festive and formal for the aroos."
  ],
  "sources": [
    {
      "label": "Harusi Hub — Somali wedding traditions in Kenya",
      "url": "https://blog.harusihub.com/post/somali-wedding-traditions-kenya/"
    }
  ]
}
```

## Borana (Borana Oromo)

- Slug: `borana` · region: North & North-Eastern · depth: full
- Language: Borana / Oromo / Afaan Oromoo (`om`)
- Index summary: “Gifts that win the consent of the whole family, then gabbaraa and mana fuudhuu.”
- Photo caption: “A Borana marriage ceremony, with both families gathered”

```json
{
  "slug": "borana",
  "name": "Borana",
  "people": "Borana Oromo",
  "region": "North & North-Eastern",
  "language": "om",
  "depth": "full",
  "summary": "Gifts that win the consent of the whole family, then gabbaraa and mana fuudhuu.",
  "stages": [
    {
      "key": "borana:the-flower",
      "name": "The “flower”",
      "meaning": "Opening gift",
      "points": [
        "The groom’s family brings a few kilograms of coffee"
      ],
      "event": {
        "invitees": "families",
        "hostedAt": "bride_home",
        "bring": [
          "Coffee"
        ]
      }
    },
    {
      "key": "borana:gabbarri",
      "name": "Gabbarri",
      "meaning": "Bride wealth and consent",
      "points": [
        "Cloth for the parents and close relatives — any one of them can veto",
        "A cow for the mother, an ox and blanket for the father, and a cow (annuna) for the mother"
      ],
      "event": {
        "invitees": "families",
        "hostedAt": "bride_home"
      }
    },
    {
      "key": "borana:gabbaraa",
      "name": "Gabbaraa",
      "meaning": "The handover",
      "points": [
        "The bride is handed to the groom; elders bless the couple (mana galmaa)"
      ],
      "event": {
        "invitees": "all",
        "hostedAt": "bride_home"
      }
    },
    {
      "key": "borana:mana-fuudhuu",
      "name": "Mana fuudhuu",
      "meaning": "Setting up the home",
      "points": [
        "A procession, a feast and household gifts; the couple share milk or honey"
      ],
      "event": {
        "invitees": "all",
        "hostedAt": "groom_home",
        "bring": [
          "Household gifts"
        ]
      }
    }
  ],
  "goodToKnow": [
    "On the day, the bride traditionally wears a gorffoo decorated with shells."
  ],
  "sources": [
    {
      "label": "Catholic University of Eastern Africa (Studocu) — Borana marriage system",
      "url": "https://www.studocu.com/row/document/catholic-university-of-eastern-africa/family-law/borana-marriage-system-traditions-courtship-and-customs/134345655"
    }
  ]
}
```

## Maasai (Ilmaasai)

- Slug: `maasai` · region: Rift Valley · depth: full
- Language: Maasai / Maa (`mas`)
- Index summary: “Cattle, beadwork and the enkiama — and a bride who never looks back.”
- Photo caption: “A Maasai marriage ceremony, with both families gathered”

```json
{
  "slug": "maasai",
  "name": "Maasai",
  "people": "Ilmaasai",
  "region": "Rift Valley",
  "language": "mas",
  "depth": "full",
  "summary": "Cattle, beadwork and the enkiama — and a bride who never looks back.",
  "stages": [
    {
      "key": "maasai:honey-and-milk",
      "name": "Honey and milk",
      "meaning": "Opening the talks",
      "points": [
        "The groom’s mother visits with honey and milk; sharing the honey means the talks can go on"
      ],
      "event": {
        "invitees": "women",
        "hostedAt": "bride_home",
        "bring": [
          "Honey and milk"
        ]
      }
    },
    {
      "key": "maasai:aadung-inkishu",
      "name": "Aadung inkishu",
      "meaning": "Agreeing the cattle",
      "points": [
        "The families agree cattle, goats and sheep, with blankets, honey, sugar and cash"
      ],
      "event": {
        "invitees": "elders",
        "hostedAt": "bride_home"
      }
    },
    {
      "key": "maasai:preparing-the-bride",
      "name": "Preparing the bride",
      "meaning": "Counsel and beadwork",
      "points": [
        "Elder women prepare her; her mother makes her enkarewa collar"
      ],
      "event": {
        "invitees": "women",
        "hostedAt": "bride_home"
      }
    },
    {
      "key": "maasai:head-shaving",
      "name": "Head-shaving",
      "meaning": "A new stage of life",
      "points": [
        "Her mother shaves her head on the morning of the wedding; her mother-in-law shaves it again later"
      ],
      "event": false
    },
    {
      "key": "maasai:enkiama",
      "name": "Enkiama",
      "meaning": "The wedding day",
      "points": [
        "Elders bless her with milk and honey beer (enaisho) using fresh grass",
        "She leaves her father’s home without looking back"
      ],
      "event": {
        "invitees": "all",
        "hostedAt": "bride_home"
      }
    },
    {
      "key": "maasai:enoyie",
      "name": "Enoyie",
      "meaning": "Welcome to the new home",
      "points": [
        "The groom’s family builds the couple a new house"
      ],
      "event": {
        "invitees": "families",
        "hostedAt": "groom_home"
      }
    }
  ],
  "goodToKnow": [
    "Each bead colour carries meaning — red for bravery, blue for the sky, green for the land."
  ],
  "sources": [
    {
      "label": "Harusi Hub — Maasai wedding traditions",
      "url": "https://blog.harusihub.com/post/maasai-wedding-traditions/"
    },
    {
      "label": "Lion Guardians — Maasai marriage",
      "url": "https://lionguardians.org/maasai-marriage/"
    }
  ]
}
```

## Samburu (Loikop)

- Slug: `samburu` · region: Rift Valley · depth: full
- Language: Samburu / Sampur (`saq`)
- Index summary: “Marriage follows the age-set system; elders negotiate and witness the handover.”
- Photo caption: “A Samburu marriage ceremony, with both families gathered”

```json
{
  "slug": "samburu",
  "name": "Samburu",
  "people": "Loikop",
  "region": "Rift Valley",
  "language": "saq",
  "depth": "full",
  "summary": "Marriage follows the age-set system; elders negotiate and witness the handover.",
  "stages": [
    {
      "key": "samburu:negotiation",
      "name": "Negotiation",
      "meaning": "By the elders",
      "points": [
        "Fathers and senior relatives negotiate, not the young man",
        "Livestock bride wealth, with goatskins, copper earrings, a milk container and a sheep"
      ],
      "event": {
        "invitees": "elders",
        "hostedAt": "bride_home"
      }
    },
    {
      "key": "samburu:grooms-arrival",
      "name": "The groom’s arrival",
      "meaning": "Coming for the bride",
      "points": [
        "The groom’s party comes with a goat that is slaughtered"
      ],
      "event": {
        "invitees": "families",
        "hostedAt": "bride_home"
      }
    },
    {
      "key": "samburu:presentation",
      "name": "Presentation",
      "meaning": "Dressing the couple",
      "points": [
        "The bride receives the necklace of a married woman"
      ],
      "event": false
    },
    {
      "key": "samburu:handover",
      "name": "The handover",
      "meaning": "Witnessed by elders",
      "points": [
        "Elders of both sides lead and witness it"
      ],
      "event": {
        "invitees": "all",
        "hostedAt": "bride_home"
      }
    },
    {
      "key": "samburu:milk-departure",
      "name": "The milk departure",
      "meaning": "Leaving with a blessing",
      "points": [
        "The couple stop four times to drink milk on their way out"
      ],
      "event": false
    }
  ],
  "goodToKnow": [
    "A man marries after his age-set has passed out of warriorhood."
  ],
  "sources": [
    {
      "label": "Harusi Hub — Samburu wedding traditions",
      "url": "https://blog.harusihub.com/post/samburu-wedding-traditions/"
    }
  ]
}
```

## Turkana (Ngiturkana)

- Slug: `turkana` · region: North & North-Eastern · depth: full
- Language: Turkana / Ng’aturkana (`tuv`)
- Index summary: “A large livestock bride wealth, a bull ritual and the elders’ blessing.”
- Photo caption: “A Turkana marriage ceremony, with both families gathered”

```json
{
  "slug": "turkana",
  "name": "Turkana",
  "people": "Ngiturkana",
  "region": "North & North-Eastern",
  "language": "tuv",
  "depth": "full",
  "summary": "A large livestock bride wealth, a bull ritual and the elders’ blessing.",
  "stages": [
    {
      "key": "turkana:emalas",
      "name": "Emalas",
      "meaning": "Agreeing to marry",
      "points": [
        "The couple agree, then involve their parents for bride-wealth talks"
      ],
      "event": false
    },
    {
      "key": "turkana:bride-wealth",
      "name": "Bride wealth",
      "meaning": "Livestock",
      "points": [
        "Cattle, camels, goats and sheep — often large, gathered over a long time",
        "Shared between the bride’s parents and wider relatives"
      ],
      "event": {
        "invitees": "elders",
        "hostedAt": "bride_home"
      }
    },
    {
      "key": "turkana:bull-ritual",
      "name": "The bull ritual",
      "meaning": "Strength and solidarity",
      "points": [
        "A bull is slaughtered; gifts of goats and meat are given"
      ],
      "event": {
        "invitees": "all"
      }
    },
    {
      "key": "turkana:taking-the-bride",
      "name": "Taking the bride",
      "meaning": "A staged departure",
      "points": [
        "Her old necklaces are replaced with new ones from the groom"
      ],
      "event": false
    },
    {
      "key": "turkana:elders-blessing",
      "name": "Elders’ blessing",
      "meaning": "The final rites",
      "points": [
        "White ochre (emunyen), water and prayer"
      ],
      "event": {
        "invitees": "families"
      }
    }
  ],
  "goodToKnow": [
    "Incomplete rites are believed to bring misfortune, so families take care to finish them."
  ],
  "sources": [
    {
      "label": "Harusi Hub — Turkana wedding traditions",
      "url": "https://blog.harusihub.com/post/turkana-wedding-traditions/"
    }
  ]
}
```

## Rendille (Rendille)

- Slug: `rendille` · region: North & North-Eastern · depth: brief
- Language: Rendille / Rendille (`rel`)
- Index summary: “Arranged between clans, with livestock bride wealth and a new house for the bride.”
- Photo caption: “A Rendille marriage ceremony, with both families gathered”

```json
{
  "slug": "rendille",
  "name": "Rendille",
  "people": "Rendille",
  "region": "North & North-Eastern",
  "language": "rel",
  "depth": "brief",
  "summary": "Arranged between clans, with livestock bride wealth and a new house for the bride.",
  "stages": [
    {
      "key": "rendille:arrangement",
      "name": "Arrangement",
      "meaning": "Between families",
      "points": [
        "Marriage within the clan is taboo, so matches are arranged with other clans"
      ],
      "event": false
    },
    {
      "key": "rendille:bride-wealth",
      "name": "Bride wealth",
      "meaning": "Livestock",
      "points": [
        "Paid in livestock"
      ],
      "event": {
        "invitees": "elders",
        "hostedAt": "bride_home"
      }
    },
    {
      "key": "rendille:the-wedding",
      "name": "The wedding",
      "meaning": "Blessing and a new house",
      "points": [
        "Often at the end of the rains; a camel is offered to God (Ngai)",
        "The bride gets her own house, built with materials from her mother’s home"
      ],
      "event": {
        "invitees": "all"
      }
    }
  ],
  "goodToKnow": [],
  "sources": [
    {
      "label": "Traditional Music & Cultures of Kenya — Rendille stages of life",
      "url": "http://www.bluegecko.org/kenya/tribes/rendille/lifestages.htm"
    }
  ]
}
```

## Teso (Iteso)

- Slug: `teso` · region: Western · depth: brief
- Language: Teso / Ateso (`teo`)
- Index summary: “Bride wealth of cattle and goats, and strict rules on which clans may marry.”
- Photo caption: “A Teso marriage ceremony, with both families gathered”

```json
{
  "slug": "teso",
  "name": "Teso",
  "people": "Iteso",
  "region": "Western",
  "language": "teo",
  "depth": "brief",
  "summary": "Bride wealth of cattle and goats, and strict rules on which clans may marry.",
  "stages": [
    {
      "key": "teso:bride-wealth",
      "name": "Bride wealth",
      "meaning": "Cattle and goats",
      "points": [
        "Often twelve of each, not all of the same sex; sheep are kept for fines, not bride wealth"
      ],
      "event": {
        "invitees": "elders",
        "hostedAt": "bride_home"
      }
    }
  ],
  "goodToKnow": [
    "You may not marry from your own clan or your mother’s clan."
  ],
  "sources": [
    {
      "label": "PlantVillage — Cultures and beliefs of the Teso community",
      "url": "https://plantvillage.psu.edu/blogposts/52-the-dream-team-blog-5-cultures-and-beliefs-of-teso-community"
    }
  ]
}
```

## Pokot (Pokot)

- Slug: `pokot` · region: Rift Valley · depth: brief
- Language: Pokot / Pökoot (`pko`)
- Index summary: “Gifts from the groom’s family to the bride’s, agreed before she moves, often paid over years.”
- Photo caption: “A Pokot marriage ceremony, with both families gathered”

```json
{
  "slug": "pokot",
  "name": "Pokot",
  "people": "Pokot",
  "region": "Rift Valley",
  "language": "pko",
  "depth": "brief",
  "summary": "Gifts from the groom’s family to the bride’s, agreed before she moves, often paid over years.",
  "stages": [
    {
      "key": "pokot:agreeing-the-gifts",
      "name": "Agreeing the gifts",
      "meaning": "Before the bride moves",
      "points": [
        "Livestock, goods and cash to her family; she receives milk cows and rights to land"
      ],
      "event": {
        "invitees": "elders",
        "hostedAt": "bride_home"
      }
    }
  ],
  "goodToKnow": [],
  "sources": [
    {
      "label": "Every Culture — Pokot marriage and family",
      "url": "https://www.everyculture.com/Africa-Middle-East/Pokot-Marriage-and-Family.html"
    }
  ]
}
```

## Kuria (Abakuria)

- Slug: `kuria` · region: Nyanza · depth: brief
- Language: Kuria / Igikuria (`kuj`)
- Index summary: “A substantial cattle bride wealth, often gathered with help from the groom’s relatives.”
- Photo caption: “A Kuria marriage ceremony, with both families gathered”

```json
{
  "slug": "kuria",
  "name": "Kuria",
  "people": "Abakuria",
  "region": "Nyanza",
  "language": "kuj",
  "depth": "brief",
  "summary": "A substantial cattle bride wealth, often gathered with help from the groom’s relatives.",
  "stages": [
    {
      "key": "kuria:bride-wealth",
      "name": "Bride wealth",
      "meaning": "Cattle",
      "points": [
        "Traditionally many head of cattle; relatives may each contribute a cow"
      ],
      "event": {
        "invitees": "elders",
        "hostedAt": "bride_home"
      }
    }
  ],
  "goodToKnow": [],
  "sources": [
    {
      "label": "Traditional Music & Cultures of Kenya — Kuria marriage",
      "url": "http://www.bluegecko.org/kenya/tribes/kuria/marriage.htm"
    }
  ]
}
```

## Kenyan Asian (Hindu, Sikh and Ismaili families)

- Slug: `kenyan-asian` · region: Nationwide · depth: full
- Language: Gujarati / ગુજરાતી (`gu`)
- Index summary: “Multi-day celebrations: mehendi and sangeet, then saptapadi, laavan or nikah.”
- Photo caption: “A Kenyan Asian marriage ceremony, with both families gathered”

```json
{
  "slug": "kenyan-asian",
  "name": "Kenyan Asian",
  "people": "Hindu, Sikh and Ismaili families",
  "region": "Nationwide",
  "language": "gu",
  "depth": "full",
  "summary": "Multi-day celebrations: mehendi and sangeet, then saptapadi, laavan or nikah.",
  "stages": [
    {
      "key": "kenyan-asian:hindu",
      "name": "Hindu",
      "meaning": "Saptapadi",
      "points": [
        "Mehendi, garba/sangeet and haldi",
        "Kanyadaan, the sacred fire and seven steps around it",
        "Sindoor and mangalsutra"
      ],
      "event": {
        "invitees": "all",
        "hostedAt": "venue"
      }
    },
    {
      "key": "kenyan-asian:sikh",
      "name": "Sikh",
      "meaning": "Anand Karaj",
      "points": [
        "Chunni ceremony, jaggo night and mehendi",
        "Milni, where the families meet",
        "Four laavan rounds around the Guru Granth Sahib"
      ],
      "event": {
        "invitees": "all",
        "hostedAt": "venue"
      }
    },
    {
      "key": "kenyan-asian:ismaili",
      "name": "Ismaili",
      "meaning": "Nikah",
      "points": [
        "Mehendi and garba evenings",
        "Nikah at the jamatkhana"
      ],
      "event": {
        "invitees": "all",
        "hostedAt": "venue"
      }
    }
  ],
  "goodToKnow": [],
  "sources": [
    {
      "label": "Harusi Hub — Indian Kenyan wedding traditions",
      "url": "https://blog.harusihub.com/post/indian-kenyan-wedding-traditions/"
    }
  ]
}
```
