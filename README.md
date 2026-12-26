# packages.blood

Free `NAME.bloodpkgs.org` subdomains for projects for the [Blood](https://blood-lang.org/) programming language, in the way of [js.org](https://js.org).

[`subdomains.json`](subdomains.json) has every subdomain. When a pull request that changes it is merged, the DNS records follow.

## What fits

The site must be **for** Blood developers. Being written in Blood is not enough.

- **Welcome:** packages, tools, frameworks, playgrounds, tutorials and community sites.
- **Not a fit:** personal sites, and games or apps that just happen to be written in Blood.
- The site has to be ready to use. No empty pages, and no automatic redirects to another domain.

## Add your project

**1. Set the custom domain where your site is hosted.** Do this before the pull request. A subdomain that points at a host where nobody has claimed it can be claimed by anyone.

On GitHub Pages, open your repository's **Settings → Pages** and enter `NAME.bloodpkgs.org` under **Custom domain**. Your `github.io` address now redirects to a page that doesn't exist yet. That is expected.

If you use Jekyll, also change `_config.yml`, because the site is no longer in a folder:

```yaml
url: https://NAME.bloodpkgs.org
baseurl: ""
```

**2. Add one line to `subdomains.json`**, in alphabetical order, and open a pull request.

```json
"discord": "infinitytmbots.github.io/discord.blood",
```

The name is your project's name in lowercase, with a hyphen for a dot or an underscore. The value is where your site is now: `OWNER.github.io/REPOSITORY` for GitHub Pages, or only the host name for another host, such as `my-site.pages.dev`.

**3. After the merge, turn on HTTPS.** Under **Settings → Pages**, select **Enforce HTTPS**. GitHub can take up to a day to offer it.

To give a subdomain back, remove it from `subdomains.json` first. Remove the custom domain from your host once that is merged.

A subdomain comes with a few [terms](https://bloodpkgs.org/terms).

## Check your project for vulnerabilities

[blood-audit](https://bloodpkgs.org/audit) is a free GitHub Action and command. It checks your Blood version and packages against published security advisories.

## How it works

- `check` runs on every pull request. It has no access to Cloudflare.
- `sync` runs when a push to `main` changes `subdomains.json`. It creates, updates and deletes records until they match `subdomains.json`.
- Every record it makes has the comment `Managed by packages.blood`. It never touches a record without that comment, and it stops if one is in the way.
- DNS has no paths, so a record points at the host only. GitHub finds the repository by its custom domain.
- Records are "DNS only" in Cloudflare. GitHub Pages can't get a certificate from behind the proxy.

To run it yourself, you need Node 24. There is nothing to install.

```sh
npm run check             # Is subdomains.json right?
npm test
npm run sync -- --dry-run # Lists the DNS changes without making them
```

The page in [`site`](site) follows the look of [blood-lang.org](https://blood-lang.org/). Its fonts, OpenMono and Anton, are under the [SIL Open Font License](site/fonts).
