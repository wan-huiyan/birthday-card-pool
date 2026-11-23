#!/usr/bin/env python3
"""Build a birthday page from the template and one event config.

Usage:  python3 build.py path/to/config.json path/to/out_dir

Validates the config (errors name the exact key), copies template/ and the event's images into out_dir,
writes event.js, gifts.js, assets/photo-credits.json and assets/favicon.svg, fills {{placeholders}} in
index.html and card.css, checks every assets/ reference resolves, then prints the Artifact publish
`files` map and the `capabilities` object. Python standard library only.
"""
import html
import json
import re
import shutil
import sys
from pathlib import Path

KIT = Path(__file__).resolve().parent.parent
TEMPLATE = KIT / 'template'
MARKER = '.birthday-kit-build'
FILLED_FILES = ['index.html', 'card.css']

# Every db rule the page needs. Restate ALL of them on any publish that passes `capabilities`.
CAPABILITIES = {
    'db': {'rules': [
        {'path': 'pool', 'read': 'view', 'write': 'owner'},
        {'path': 'pool/{self}', 'write': 'interact'},
        {'path': 'votes', 'read': 'view', 'write': 'owner'},
        {'path': 'votes/{self}', 'write': 'interact'},
    ]},
    'user': {},
}

LINE_ICONS = {'pot', 'bottle', 'gift', 'book', 'cup', 'plant', 'ticket', 'star', 'heart'}
CLAY_ART = {'cake', 'hat', 'heart', 'balloon', 'bowl', 'bottle', 'star', 'sparkle', 'blobRose', 'blobSage',
            'slice', 'pot', 'gift', 'book', 'cup', 'plant'}

# Header brand marks (36x36, stroked by CSS) and their favicon versions (drawn white on the theme colour).
BRAND_MARKS = {
    'pot-plant': '<path d="M9 17h18c0 9-4 13-9 13S9 26 9 17Z"/><path d="M18 17V5m0 6c-5 0-7-3-7-6 5 0 7 3 7 6Zm0 4c5 0 7-3 7-6-5 0-7 3-7 6ZM12 31h12"/>',
    'gift': '<rect x="6" y="14" width="24" height="6" rx="1.5"/><path d="M8 20v11h20V20M18 14v17"/><path d="M18 14h-5a3.5 3.5 0 1 1 3.5-3.5Zm0 0h5a3.5 3.5 0 1 0-3.5-3.5Z"/>',
    'cake': '<path d="M7 30h22V19H7Z"/><path d="M7 23c2.5 2 4.5-2 7 0s4.5-2 7 0 4.5-2 8 0M18 19v-6"/><path d="M18 12.5c-1.8-1-1.4-3.2 0-5.5 1.4 2.3 1.8 4.5 0 5.5Z"/>',
    'heart': '<path d="M18 30C11 25 6 21 6 14.5 6 11 8.6 8.5 12 8.5c2.6 0 4.6 1.5 6 3.6 1.4-2.1 3.4-3.6 6-3.6 3.4 0 6 2.5 6 6C30 21 25 25 18 30Z"/>',
}

# Tokens the build fills. Anything else in {braces} must be a run-time token or the build stops.
RUNTIME_TOKENS = {'amount', 'range', 'count', 'more', 'idea', 'base', 'fee'}

# Default copy. Every key can be overridden in config.copy. Tokens: see config/schema.md.
DEFAULT_COPY = {
    # page head and hero
    'metaDescription': 'A little birthday love for {name}. Sign {their} birthday card, chip in to a shared gift, and choose a {city} {categoriesOr} experience together.',
    'ogTitle': 'For {name}, with love — {brand}',
    'pageTitle': 'For {name}, with love — {brand}',
    'ogDescription': 'A birthday card, a shared gift pool, and a lovely experience made possible together.',
    'ctaSign': 'Sign {their} card',
    'portraitNote': 'The {noun}',
    # card
    'cardTitle': 'Sign {names} card.',
    'coverSrText': 'The card cover: {coverDescription}. Opens to the messages inside.',
    'messagePlaceholder': 'Happy birthday, {name}! …',
    'dialogTitle': 'Happy birthday, {name}.',
    'chipInNote': 'Roughly {perMin}–{perMax} each, arranged privately before buying. Nothing is paid here.',
    'signedToast': 'You’ve signed {names} card',
    'fontSample': '{name}',
    # pool and vote
    'poolEstimateNote': 'A rough guide based on {perMin}–{perMax} per person, not money pledged or collected.',
    'voteLegend': 'Which kind would {they} love?',
    'voteHint': None,  # filled below from the number of categories
    'statusMin': 'Possible at about {perMin} each',
    'statusMax': 'Possible at about {perMax} each',
    'milestoneMin': 'About {perMin} each',
    'milestoneMax': 'About {perMax} each',
    'nextLabelSimple': 'A lovely gift for {name}',
    'nextLabelNone': 'A {cat0} gift for {name}',
    'progressValueText': '{range} estimated from {count} people at roughly {perMin}–{perMax} each. A {amount} gift idea is shown; actual contributions are arranged privately.',
    'noGiftNote': '{simple} would make a lovely {cat0} gift.',
    'simpleGiftNote': '{simple} would already make a lovely gift.',
    'completeGiftStarts': 'A complete gift for {name} starts at {amount}.',
    'possibleAtMin': 'It looks possible at about {perMin} each with everyone who has joined.',
    'possibleAtMax': 'It looks possible at about {perMax} each with everyone who has joined.',
    'poolMethod': 'The pool uses the number of people who have joined and a rough guide of {perMin}–{perMax} each. Joining does not record an individual amount or collect a payment. Actual contributions can be arranged privately before a voucher is bought.',
    # gift suggestions and catalogue
    'forName': 'for {name}',
    'priceNote': 'Totals are for {name}, using a digital voucher. Travel and optional delivery are extra.',
    'catalogueTitle': 'Find {their} favourite afternoon.',
    'catalogueCountInitial': 'Thoughtful experiences from {from}',
    # The catalogue subtitle once the page has loaded: the starter gifts are the first list on the page.
    'catalogueCountOne': 'One thoughtful choice at {amount} or less, complete gifts in their own right.',
    'catalogueCountMany': '{count} thoughtful choices at {amount} or less, complete gifts in their own right.',
    'catalogueCountTail': 'There’s no need to aim higher.',
    'catalogueCountFiltered': 'Showing gifts within the headcount estimate.',
    'catalogueCountEmpty': 'Thoughtful experiences for {name}',
    'moreGiftsLimit': 'All under {limit}',
    'moreGiftsNote': 'These alternatives are all below {limit} in total for {name}. The starter gifts above are complete gifts on their own. Possibility labels use a headcount estimate, with actual contributions arranged privately.',
    'possibleTitle': 'With around {perMax} each',
    'possibleNote': 'These optional pairings look possible within the {amount} headcount estimate at roughly {perMax} each. Actual contributions can be arranged privately before buying.',
    'feeNote': '{base} for the class + {fee} for finishing, paid on the day.',
    'lovedNoFit': 'The top-voted gifts don’t fit the pool yet. {more} chipping in would unlock {idea} ({amount}) at about {perMax} each.',
    'lovedFitsMin': 'Fits at about {perMin} each',
    'lovedFitsMax': 'Fits at about {perMax} each',
    'detailTotal': 'Total for {name}',
    'detailKeeps': 'What {they} keep{s}',
    'savedFor': 'For {name}',
    'savedIntroTail': 'Each price is for {names} gift; a vote does not book a class.',
    # pairings (used only when config.pairing is set)
    'pairingMoreText': 'Each total includes one {pairA} voucher and one {pairB} voucher for {name}.',
    'pairingIntro': 'One {pairA} class and one {pairB} class for {name}. Buy the two vouchers below; {they} book{s} them separately, on dates that suit {them}.',
    'pairingSavedTitle': '{PairA} & {pairB} pairing',
    'pairingMilestoneLabel': '{PairA} + {pairB}',
    # good to know, footer, sources dialog
    'goodToKnowText': 'Every experience in this edit has a gift-voucher option. Your friend can choose an available date, and we’ll show you exactly what to select.',
    'goodToKnowSmall': None,  # filled below: depends on whether there are pairings
    'footerTagline': 'A considered little collection of {city} experiences.',
    'checkedLine': 'Provider information checked {reviewed}.',
    'sourcesIntro': 'All prices and inclusions come from the providers’ own published pages, reviewed on {reviewed}. Our recommendations are editorial choices based on making time, keepsakes, value and gift flexibility. Prices and class dates may change.',
    'priceMethod': 'Totals are for {name} and use a digital voucher. Optional postage, gift packaging and travel are excluded.',
    'bookingNote': 'Gift buttons open the provider’s own site in a new tab.',
}
# Keys that index.html uses (filled at build time). The rest go to EVENT.copy for the scripts.
HTML_COPY_KEYS = {'metaDescription', 'ogTitle', 'pageTitle', 'ogDescription', 'ctaSign', 'portraitNote', 'cardTitle',
                  'coverSrText', 'messagePlaceholder', 'dialogTitle', 'chipInNote', 'poolEstimateNote', 'voteLegend',
                  'priceNote', 'catalogueTitle',
                  'catalogueCountInitial', 'moreGiftsLimit', 'possibleTitle', 'goodToKnowText', 'goodToKnowSmall',
                  'footerTagline', 'checkedLine'}

TOP_KEYS = {'$schema-doc', 'person', 'brand', 'locale', 'currencySymbol', 'themeColor', 'city', 'storagePrefix',
            'shareUrl', 'budget', 'images', 'hero', 'categories', 'pairing', 'catalogue', 'copy'}
EXPERIENCE_REQUIRED = {'id': str, 'category': str, 'provider': str, 'name': str, 'price': (int, float),
                       'duration': (int, float), 'keepsake': str, 'description': str, 'pros': list, 'cons': list,
                       'voucherLabel': str, 'voucherNote': str, 'collection': str, 'giftUrl': str, 'classUrl': str,
                       'area': str, 'location': str, 'image': str, 'sources': list}
EXPERIENCE_OPTIONAL = {'providerId': str, 'basePrice': (int, float), 'keepingFee': (int, float), 'voucherShort': str,
                       'imagePosition': str, 'selectionNote': str, 'notes': list, 'pickLabel': str, 'pickReason': str,
                       'milestoneLabel': str, 'recommendationReason': str, 'private': dict}
# Research notes that are accepted in the config but NEVER written into the page. Everything else in an
# experience is public: it goes into gifts.js, which any visitor can read with view-source.
EXPERIENCE_PRIVATE = {'private', 'recommendationReason'}

errors = []


def err(key, message):
    errors.append(f'config.{key}: {message}')


def need(obj, key, kind, path, optional=False):
    if not isinstance(obj, dict) or key not in obj or obj[key] is None:
        if not optional:
            err(path + key, f'required ({kind_name(kind)})')
        return None
    value = obj[key]
    if kind in ((int, float), int, float) and isinstance(value, bool):
        err(path + key, f'must be a {kind_name(kind)}, got {value!r}')
        return None
    if not isinstance(value, kind):
        err(path + key, f'must be a {kind_name(kind)}, got {type(value).__name__}')
        return None
    if isinstance(value, str) and not value.strip():
        err(path + key, 'must not be empty')
        return None
    return value


def kind_name(kind):
    names = {str: 'string', list: 'list', dict: 'object', int: 'integer', float: 'number', (int, float): 'number', bool: 'true/false'}
    return names.get(kind, str(kind))


def money(symbol, amount):
    text = f'{amount:,.2f}'.rstrip('0').rstrip('.')
    return symbol + text


def join_words(words, last='and'):
    words = list(words)
    if len(words) <= 1:
        return ''.join(words)
    return ', '.join(words[:-1]) + f' {last} ' + words[-1]


def esc(text):
    return html.escape(str(text), quote=True)


SLUG = re.compile(r'^[a-z0-9][a-z0-9-]{0,40}$')


def main(argv):
    if len(argv) != 3:
        print(__doc__.strip())
        return 2
    config_path = Path(argv[1]).resolve()
    out = Path(argv[2]).resolve()
    try:
        cfg = json.loads(config_path.read_text(encoding='utf-8'))
    except FileNotFoundError:
        print(f'ERROR: no config file at {config_path}')
        return 1
    except json.JSONDecodeError as e:
        print(f'ERROR: {config_path} is not valid JSON: {e}')
        return 1
    if not isinstance(cfg, dict):
        print('ERROR: the config must be a JSON object')
        return 1
    for key in cfg:
        if key not in TOP_KEYS:
            err(key, 'unknown key (typo?). Allowed: ' + ', '.join(sorted(TOP_KEYS - {'$schema-doc'})))

    # ---------- person ----------
    person = need(cfg, 'person', dict, '') or {}
    name = need(person, 'name', str, 'person.') or 'Name'
    pronouns = need(person, 'pronouns', dict, 'person.') or {}
    pr = {k: need(pronouns, k, str, 'person.pronouns.') or k for k in ('they', 'them', 'their', 'theirs')}
    noun = need(person, 'noun', str, 'person.') or 'birthday star'
    sticker_word = person.get('stickerWord') or name.split()[0]
    if sticker_word not in name:
        err('person.stickerWord', f'must be part of person.name ({name!r})')
    # Verb agreement: "she keeps" / "they keep". Plural "they" unless the subject pronoun is she/he/it.
    verb_s = 's' if pr['they'].lower() in ('she', 'he', 'it') else ''
    verb_s = person.get('verbS', verb_s)

    # ---------- brand, locale, money ----------
    brand = need(cfg, 'brand', dict, '') or {}
    brand_name = need(brand, 'name', str, 'brand.') or 'Birthday'
    mark = brand.get('mark', 'gift')
    if mark not in BRAND_MARKS:
        err('brand.mark', f'must be one of {sorted(BRAND_MARKS)}, got {mark!r}')
        mark = 'gift'
    locale = cfg.get('locale', 'en-GB')
    symbol = need(cfg, 'currencySymbol', str, '') or '£'
    theme = cfg.get('themeColor', '#344c3c')
    if not re.match(r'^#[0-9a-fA-F]{6}$', str(theme)):
        err('themeColor', f'must be a #rrggbb colour, got {theme!r}')
    city = need(cfg, 'city', str, '') or ''
    prefix = need(cfg, 'storagePrefix', str, '') or 'birthday'
    if prefix and not SLUG.match(prefix):
        err('storagePrefix', 'use lowercase letters, digits and hyphens (it names this browser storage)')
    share_url = cfg.get('shareUrl', '')
    if share_url and not re.match(r'^https://claude\.ai/(code/)?artifact/[\w-]+$', share_url):
        err('shareUrl', f'must be the claude.ai artifact link, e.g. https://claude.ai/artifact/AbC123, got {share_url!r}')

    budget = need(cfg, 'budget', dict, '') or {}
    b = {k: need(budget, k, (int, float), 'budget.') for k in ('perPersonMin', 'perPersonMax', 'simpleGift', 'giftLimit')}
    if all(v is not None for v in b.values()):
        if not 0 < b['perPersonMin'] <= b['perPersonMax']:
            err('budget.perPersonMin', 'must be above 0 and not above budget.perPersonMax')
        if not 0 < b['simpleGift'] < b['giftLimit']:
            err('budget.simpleGift', 'must be above 0 and below budget.giftLimit')
    b = {k: (v if v is not None else 1) for k, v in b.items()}

    # ---------- categories and pairing ----------
    categories = need(cfg, 'categories', list, '') or []
    if not 1 <= len(categories) <= 4:
        err('categories', f'needs 1 to 4 categories, got {len(categories)}')
    cat_ids = []
    cats_out = []
    for i, c in enumerate(categories):
        p = f'categories[{i}].'
        cid = need(c, 'id', str, p)
        if cid and not SLUG.match(cid):
            err(p + 'id', 'use lowercase letters, digits and hyphens')
        if cid in cat_ids:
            err(p + 'id', f'duplicate category id {cid!r}')
        cat_ids.append(cid)
        label = need(c, 'label', str, p) or cid
        icon = c.get('icon', 'gift')
        if icon not in LINE_ICONS:
            err(p + 'icon', f'must be one of {sorted(LINE_ICONS)}, got {icon!r}')
        art = c.get('art', 'gift')
        if art not in CLAY_ART:
            err(p + 'art', f'must be one of {sorted(CLAY_ART)}, got {art!r}')
        cats_out.append({'id': cid, 'label': label, 'tagLabel': c.get('tagLabel', label), 'icon': icon, 'art': art})

    pairing = cfg.get('pairing')
    pair_labels = ('', '')
    if pairing is not None:
        if not isinstance(pairing, dict):
            err('pairing', 'must be an object, or leave it out for no pairings')
            pairing = None
        else:
            pc = need(pairing, 'categories', list, 'pairing.') or []
            if len(pc) != 2 or pc[0] == pc[1] or any(x not in cat_ids for x in pc):
                err('pairing.categories', f'must be two different category ids from {cat_ids}, got {pc!r}')
                pairing = None
            else:
                pair_labels = tuple(next(c['label'] for c in cats_out if c['id'] == x) for x in pc)
                need(pairing, 'headline', list, 'pairing.')
                need(pairing, 'default', dict, 'pairing.')
                for k in ('label', 'reason'):
                    need(pairing.get('default') or {}, k, str, 'pairing.default.')

    # ---------- catalogue ----------
    catalogue = need(cfg, 'catalogue', dict, '') or {}
    reviewed = need(catalogue, 'reviewedDate', str, 'catalogue.') or ''
    experiences = need(catalogue, 'experiences', list, 'catalogue.') or []
    if not experiences:
        err('catalogue.experiences', 'needs at least one gift')
    ids = set()
    for i, x in enumerate(experiences):
        p = f'catalogue.experiences[{i}].'
        if not isinstance(x, dict):
            err(p[:-1], 'must be an object')
            continue
        for k, kind in EXPERIENCE_REQUIRED.items():
            need(x, k, kind, p)
        for k, kind in EXPERIENCE_OPTIONAL.items():
            need(x, k, kind, p, optional=True)
        for k in x:
            if k not in EXPERIENCE_REQUIRED and k not in EXPERIENCE_OPTIONAL:
                err(p + k, 'unknown key (typo?)')
        xid = x.get('id')
        if isinstance(xid, str):
            if not SLUG.match(xid):
                err(p + 'id', 'use lowercase letters, digits and hyphens (no "+": it joins pairing ids)')
            if xid in ids:
                err(p + 'id', f'duplicate id {xid!r}')
            ids.add(xid)
        if x.get('category') is not None and x.get('category') not in cat_ids:
            err(p + 'category', f'must be one of the category ids {cat_ids}, got {x.get("category")!r}')
        for j, s in enumerate(x.get('sources') or []):
            need(s, 'label', str, f'{p}sources[{j}].')
            need(s, 'url', str, f'{p}sources[{j}].')
        for j, n in enumerate(x.get('notes') or []):
            need(n, 'label', str, f'{p}notes[{j}].')
            need(n, 'text', str, f'{p}notes[{j}].')
        if isinstance(x.get('keepingFee'), (int, float)) and x['keepingFee'] and not isinstance(x.get('basePrice'), (int, float)):
            err(p + 'basePrice', 'required when keepingFee is set (the fee note shows both)')
    for c in cats_out:
        if c['id'] and not any(x.get('category') == c['id'] for x in experiences if isinstance(x, dict)):
            err('categories', f'category {c["id"]!r} has no gifts in catalogue.experiences')
    if pairing:
        for i, r in enumerate(pairing.get('rules') or []):
            for side in ('first', 'second'):
                if r.get(side) and r[side] not in ids:
                    err(f'pairing.rules[{i}].{side}', f'no gift with id {r[side]!r}')
            if not (r.get('first') or r.get('second')):
                err(f'pairing.rules[{i}]', 'needs "first" and/or "second"')
            for k in ('label', 'reason'):
                need(r, k, str, f'pairing.rules[{i}].')

    prices = [x['price'] for x in experiences if isinstance(x, dict) and isinstance(x.get('price'), (int, float))]
    under = [p for p in prices if p < b['giftLimit']]
    if prices and not under:
        err('budget.giftLimit', f'every gift costs at least the limit ({money(symbol, b["giftLimit"])}), so nothing would be suggested')
    floor = min(under) if under else 0

    # ---------- images ----------
    images = need(cfg, 'images', dict, '') or {}
    assets_dir_raw = need(images, 'assetsDir', str, 'images.') or '.'
    assets_dir = (config_path.parent / assets_dir_raw).resolve()
    if not assets_dir.is_dir():
        err('images.assetsDir', f'folder not found: {assets_dir}')
    hero = need(images, 'hero', dict, 'images.') or {}
    cover = need(images, 'cover', dict, 'images.') or {}
    for label, img in (('hero', hero), ('cover', cover)):
        for k, kind in (('file', str), ('width', int), ('height', int), ('alt', str)):
            need(img, k, kind, f'images.{label}.')
    need(cover, 'description', str, 'images.cover.')
    seam_set = 'seamFraction' in cover
    seam = cover.get('seamFraction', 0.5)
    if not isinstance(seam, (int, float)) or not 0.1 <= seam <= 0.9:
        err('images.cover.seamFraction', f'must be a number from 0.1 to 0.9 (where the doors split, as a fraction of the photo width), got {seam!r}')

    hero_cfg = cfg.get('hero') or {}
    stickers = hero_cfg.get('stickers') or ['cake', 'hat', 'heart', 'balloon', 'star', 'sparkle', 'gift']
    for s in stickers:
        if s not in CLAY_ART:
            err('hero.stickers', f'{s!r} is not a clay art key; use {sorted(CLAY_ART)}')
    floaters = hero_cfg.get('floaters') or [c['art'] for c in cats_out[:2]]
    for s in floaters:
        if s not in CLAY_ART:
            err('hero.floaters', f'{s!r} is not a clay art key; use {sorted(CLAY_ART)}')
    hero_lines = hero_cfg.get('lines') or ['A little birthday love,', 'from all of us.', 'Let’s make something lovely happen.']

    # Keep going after structural errors so one run reports the text and token problems too.
    # The placeholders below only stand in for missing values; nothing is written while errors exist.
    if not cats_out:
        cats_out = [{'id': 'x', 'label': 'gift', 'tagLabel': 'gift', 'icon': 'gift', 'art': 'gift'}]

    # ---------- tokens ----------
    cap = lambda s: s[:1].upper() + s[1:]
    tag_labels = [c['tagLabel'] for c in cats_out]
    tokens = {
        'name': name, 'names': name + '’s', 'noun': noun, 'Noun': cap(noun), 's': verb_s,
        'they': pr['they'], 'them': pr['them'], 'their': pr['their'], 'theirs': pr['theirs'],
        'They': cap(pr['they']), 'Them': cap(pr['them']), 'Their': cap(pr['their']),
        'city': city, 'brand': brand_name, 'reviewed': reviewed,
        'perMin': money(symbol, b['perPersonMin']), 'perMax': money(symbol, b['perPersonMax']),
        'simple': money(symbol, b['simpleGift']), 'limit': money(symbol, b['giftLimit']), 'from': money(symbol, floor),
        'cat0': cats_out[0]['label'].lower(),
        'categoriesOr': join_words([c['label'].lower() for c in cats_out], 'or'),
        'categoriesAnd': join_words([tag_labels[0]] + [t.lower() for t in tag_labels[1:]], '&'),
        'pairA': pair_labels[0].lower(), 'pairB': pair_labels[1].lower(), 'PairA': pair_labels[0], 'PairB': pair_labels[1],
        'coverDescription': '',
    }

    def fill(text, where, runtime=False):
        def sub(m):
            k = m.group(1)
            if k in tokens:
                return tokens[k]
            if runtime and k in RUNTIME_TOKENS:
                return m.group(0)
            err(where, f'unknown token {{{k}}}' + (' (run-time tokens are only allowed in copy used by the scripts)' if k in RUNTIME_TOKENS else ''))
            return m.group(0)
        return re.sub(r'\{(\w+)\}', sub, str(text))

    tokens['coverDescription'] = fill(cover.get('description') or '', 'images.cover.description')

    # ---------- copy ----------
    copy_cfg = cfg.get('copy') or {}
    if not isinstance(copy_cfg, dict):
        err('copy', 'must be an object of text overrides')
        copy_cfg = {}
    defaults = dict(DEFAULT_COPY)
    defaults['voteHint'] = ('Pick one or both. ' if len(cats_out) == 2 else 'Pick one or more. ' if len(cats_out) > 2 else '') + 'Tap again to undo.'
    defaults['goodToKnowSmall'] = ('Pairings are two separate gifts, booked independently.' if pairing
                                   else 'Each gift is a voucher, booked on a date that suits.')
    for k in copy_cfg:
        if k not in defaults:
            err(f'copy.{k}', 'unknown copy key (typo?). See config/schema.md for the list')
    copy = {}
    for k, default in defaults.items():
        raw = copy_cfg.get(k, default)
        if not isinstance(raw, str):
            err(f'copy.{k}', 'must be a string')
            continue
        copy[k] = fill(raw, f'copy.{k}', runtime=k not in HTML_COPY_KEYS)

    # ---------- experiences and photos ----------
    def fill_deep(value, where):
        if isinstance(value, str):
            return fill(value, where)
        if isinstance(value, list):
            return [fill_deep(v, f'{where}[{i}]') for i, v in enumerate(value)]
        if isinstance(value, dict):
            return {k: fill_deep(v, f'{where}.{k}') for k, v in value.items()}
        return value

    gifts = []
    for i, x in enumerate(experiences):
        if not isinstance(x, dict):
            continue
        # Private research notes are dropped here, before anything is filled or written: they never reach gifts.js.
        public = {k: v for k, v in x.items() if k not in EXPERIENCE_PRIVATE}
        g = fill_deep(public, f'catalogue.experiences[{i}]')
        g['providerId'] = g.get('providerId') or re.sub(r'[^a-z0-9]+', '-', str(g.get('provider', '')).lower()).strip('-')
        g['voucherShort'] = g.get('voucherShort') or g.get('voucherLabel', '')
        g['image'] = 'assets/' + str(g.get('image', ''))
        gifts.append(g)
    photos = catalogue.get('photos') or []
    for i, ph in enumerate(photos):
        for k in ('file', 'credit', 'caption', 'page'):
            need(ph, k, str, f'catalogue.photos[{i}].')
    # Hidden credits stay in the config only: photo-credits.json is public, so they are not written into it.
    photos = [ph for ph in photos if isinstance(ph, dict) and not ph.get('hidden')]

    rules = []
    pairing_out = None
    if pairing:
        for r in pairing.get('rules') or []:
            if isinstance(r, dict):
                rules.append({k: fill(v, 'pairing.rules') for k, v in r.items()})
        pairing_out = {
            'categories': pairing['categories'],
            'headline': [fill(h, 'pairing.headline') for h in pairing.get('headline') or []],
            'milestoneLabel': copy.get('pairingMilestoneLabel', ''),
            'savedTitle': copy.get('pairingSavedTitle', ''),
            'default': {k: fill(v, 'pairing.default') for k, v in (pairing.get('default') or {}).items()},
            'rules': rules,
        }
    fallback = catalogue.get('fallbackLinks')
    if not fallback:
        seen = {}
        for g in gifts:
            seen.setdefault(g.get('category'), {'label': g.get('provider', ''), 'url': g.get('giftUrl', '')})
        fallback = list(seen.values())

    # Check the tokens in the image and hero text now too, so they are reported in the same run.
    for key, text in (('images.hero.alt', hero.get('alt')), ('images.hero.shareAlt', hero.get('shareAlt')),
                      ('images.cover.alt', cover.get('alt')), ('images.cover.caption', cover.get('caption')),
                      ('hero.titleBefore', hero_cfg.get('titleBefore'))):
        if isinstance(text, str):
            fill(text, key)
    for key, items in (('hero.lines', hero_lines), ('hero.caption', hero_cfg.get('caption') or [])):
        for i, line in enumerate(items if isinstance(items, list) else []):
            fill(line, f'{key}[{i}]')

    # ---------- files to copy (each named by the key that asks for it) ----------
    wanted = {}
    for label, img in (('hero', hero), ('cover', cover)):
        if isinstance(img.get('file'), str):
            wanted.setdefault(img['file'], f'images.{label}.file')
    for i, x in enumerate(experiences):
        if isinstance(x, dict) and isinstance(x.get('image'), str):
            wanted.setdefault(x['image'], f'catalogue.experiences[{i}].image')
    for i, ph in enumerate(catalogue.get('photos') or []):
        if isinstance(ph, dict) and isinstance(ph.get('file'), str) and not ph.get('hidden'):
            wanted.setdefault(ph['file'], f'catalogue.photos[{i}].file')
    if assets_dir.is_dir():
        for f, key in wanted.items():
            if not (assets_dir / f).is_file():
                err(key, f'file {f!r} is not in images.assetsDir ({assets_dir})')
    needed = set(wanted)
    if errors:
        return fail()

    # ---------- write out_dir ----------
    if out.exists():
        if any(out.iterdir()) and not (out / MARKER).exists():
            print(f'ERROR: {out} is not empty and was not made by this build. Pick an empty or new folder.')
            return 1
        shutil.rmtree(out)
    shutil.copytree(TEMPLATE, out)
    (out / MARKER).write_text('Built by birthday-kit/scripts/build.py. This folder is replaced on every build.\n')
    for f in sorted(needed):
        shutil.copy2(assets_dir / f, out / 'assets' / f)

    event = {
        'person': {'name': name, 'noun': noun, 'pronouns': pr},
        'locale': locale,
        'currencySymbol': symbol,
        'storagePrefix': prefix,
        'shareUrl': share_url,
        'budget': {
            'perPersonMinPence': round(b['perPersonMin'] * 100), 'perPersonMaxPence': round(b['perPersonMax'] * 100),
            'simpleGiftPence': round(b['simpleGift'] * 100), 'giftLimitPence': round(b['giftLimit'] * 100),
        },
        'categories': cats_out,
        'pairing': pairing_out,
        'copy': {k: v for k, v in copy.items() if k not in HTML_COPY_KEYS},
    }
    header = '// Generated by birthday-kit/scripts/build.py from ' + config_path.name + '. Do not edit: change the config and rebuild.\n'
    (out / 'event.js').write_text(header + 'export const EVENT = ' + json.dumps(event, ensure_ascii=False, indent=2) + ';\n', encoding='utf-8')
    (out / 'gifts.js').write_text(header + 'export const reviewedDate = ' + json.dumps(reviewed, ensure_ascii=False) + ';\n'
                                  + 'export const experiences = ' + json.dumps(gifts, ensure_ascii=False, indent=2) + ';\n', encoding='utf-8')
    (out / 'assets' / 'photo-credits.json').write_text(json.dumps(photos, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    (out / 'assets' / 'favicon.svg').write_text(
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><rect width="48" height="48" rx="12" fill="' + theme + '"/>'
        '<g transform="translate(6 6)" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'
        + BRAND_MARKS[mark] + '</g></svg>\n', encoding='utf-8')

    # ---------- placeholders ----------
    vote_options = ''.join(
        '<button type="button" class="vote-option" data-vote-kind="{id}" aria-pressed="false" disabled><span class="vote-option-top">'
        '<span class="icon" data-icon="{icon}"></span><span class="vote-name">{label}</span><span class="vote-count" id="vote-count-{id}">–</span></span>'
        '<span class="vote-bar" aria-hidden="true"><span id="vote-bar-{id}"></span></span></button>'.format(id=esc(c['id']), icon=esc(c['icon']), label=esc(c['label']))
        for c in cats_out)
    caption_parts = hero_cfg.get('caption') or ['{categoriesAnd}', '{city}', 'Gifts from {from}']
    hero_alt = fill(hero['alt'], 'images.hero.alt')
    values = {k: esc(copy[k]) for k in HTML_COPY_KEYS}
    values.update({
        'lang': esc(locale), 'themeColor': esc(theme), 'ogImageAlt': esc(fill(hero.get('shareAlt') or hero['alt'], 'images.hero.shareAlt')),
        'brandAria': esc(brand_name.replace('&', 'and') + ' home'),
        'html:brandMark': '<svg viewBox="0 0 36 36">' + BRAND_MARKS[mark] + '</svg>',
        'html:brandName': esc(brand_name).replace(' &amp; ', ' <i>&</i> '),
        'stickerWord': esc(sticker_word), 'stickers': esc(' '.join(stickers)), 'floaters': esc(' '.join(floaters)),
        'html:heroTitle': esc(fill(hero_cfg.get('titleBefore', 'For '), 'hero.titleBefore')) + esc(name) + '.<br>With a little <em>love.</em>',
        'html:heroLines': '<br>'.join(esc(fill(line, 'hero.lines')) for line in hero_lines),
        'html:heroCaption': ' <span>·</span> '.join(esc(fill(part, 'hero.caption')) for part in caption_parts),
        'heroSrc': 'assets/' + esc(hero['file']), 'heroW': str(hero['width']), 'heroH': str(hero['height']), 'heroAlt': esc(hero_alt),
        'coverSrc': 'assets/' + esc(cover['file']), 'coverW': str(cover['width']), 'coverH': str(cover['height']),
        'coverSeam': str(seam), 'coverAlt': esc(fill(cover['alt'], 'images.cover.alt')),
        'coverCaption': esc(fill(cover.get('caption', 'A little keepsake for the card.'), 'images.cover.caption')),
        'html:cardInsideTitle': 'Happy birthday, <em>' + esc(name) + '.</em>',
        'html:voteOptions': vote_options,
        'html:noscriptLinks': 'You can browse gift vouchers directly at '
            + join_words('<a href="' + esc(l['url']) + '">' + esc(l['label']) + '</a>' for l in fallback) + '.',
    })
    if errors:
        return fail()
    for rel in FILLED_FILES:
        path = out / rel
        text = path.read_text(encoding='utf-8')

        def put(m):
            key = m.group(1)
            if key not in values:
                err(f'(template {rel})', f'no value for placeholder {{{{{key}}}}}')
                return m.group(0)
            return values[key]
        text = re.sub(r'\{\{([\w:]+)\}\}', put, text)
        if '{{' in text:
            err(f'(template {rel})', 'a {{placeholder}} was left unfilled')
        path.write_text(text, encoding='utf-8')
    if errors:
        return fail()

    # ---------- check every assets/ reference resolves, and list every file ----------
    refs = set()
    for p in out.rglob('*'):
        if p.suffix in ('.html', '.css', '.js', '.json') and p.is_file():
            refs |= set(re.findall(r'assets/[\w.\-/]+\.\w+', p.read_text(encoding='utf-8')))
    broken = sorted(r for r in refs if not (out / r).is_file())
    if broken:
        for r in broken:
            err('(output)', f'{r} is referenced but missing from {out}')
        return fail()
    files = {}
    for p in sorted(out.rglob('*')):
        rel = p.relative_to(out).as_posix()
        if p.is_file() and rel not in ('index.html', MARKER):
            files[rel] = str(p)
    asset_files = {r for r in files if r.startswith('assets/')}
    on_disk = {p.relative_to(out).as_posix() for p in (out / 'assets').rglob('*') if p.is_file()}
    assert asset_files == on_disk, 'every asset must be in the files map'

    print(f'Built {out}')
    print(f'  {len(gifts)} gifts in {len(cats_out)} categories ({", ".join(c["id"] for c in cats_out)}); '
          f'pairings: {"on (" + " + ".join(pairing_out["categories"]) + ")" if pairing_out else "off"}')
    if not seam_set:
        print('\nWARNING: images.cover.seamFraction is not set, so the doors split at the middle (0.5).')
        print('  Check by eye (references/cover-art.md) that the split falls in a gap between faces, then set it.')
    if not share_url:
        print('\nWARNING: shareUrl is empty, so "Copy page link" copies the page\'s own frame address, which is the wrong link.')
        print('  Publish once, put the returned claude.ai/artifact/... link in config.shareUrl, rebuild and publish again to the same url.')
    print('\nArtifact publish: file_path =', out / 'index.html')
    print('files (publish EVERY entry, assets included; leaving one out breaks images):')
    print(json.dumps(files, indent=2))
    print('capabilities (restate ALL rules on every publish that passes capabilities):')
    print(json.dumps(CAPABILITIES))
    return 0


def fail():
    print('Config problems, nothing was built:' if errors else '')
    for e in errors:
        print('  - ' + e)
    return 1


if __name__ == '__main__':
    sys.exit(main(sys.argv))
