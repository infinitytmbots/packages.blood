# packages.blood

Free `NAME.bloodpkgs.org` subdomains for the docs of [Blood](https://blood-lang.org/) packages, in the way of [js.org](https://js.org).

[`subdomains.json`](subdomains.json) has every subdomain. When a pull request that changes it is merged, the DNS records follow.

## Add your package

**1. Set the custom domain where your docs are hosted.** Do this before the pull request. A subdomain that points at a host where nobody has claimed it can be claimed by anyone.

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

The name is your package's name in lowercase, with a hyphen for a dot or an underscore. The value is where your docs are now: `OWNER.github.io/REPOSITORY` for GitHub Pages, or only the host name for another host, such as `my-docs.pages.dev`.

**3. After the merge, turn on HTTPS.** Under **Settings → Pages**, select **Enforce HTTPS**. GitHub can take up to a day to offer it.

To give a subdomain back, remove it from `subdomains.json` first. Remove the custom domain from your host once that is merged.

## How it works

- `check` runs on every pull request. It has no access to Cloudflare.
- `sync` runs on every push to `main`. It creates, updates and deletes records until they match `subdomains.json`.
- Every record it makes has the comment `Managed by packages.blood`. It never touches a record without that comment, and it stops if one is in the way.
- DNS has no paths, so a record points at the host only. GitHub finds the repository by its custom domain.
- Records are "DNS only" in Cloudflare. GitHub Pages can't get a certificate from behind the proxy.

To run it yourself, you need Node 24. There is nothing to install.

```sh
npm run check             # Is subdomains.json right?
npm test
npm run sync -- --dry-run # Lists the DNS changes without making them
```

## Set up

Once, for whoever runs the domain:

1. In Cloudflare, create an API token with the permission **Zone → DNS → Edit**, for the zone `bloodpkgs.org` only.
2. In this repository's **Settings → Secrets and variables → Actions**, add the token as the secret `CLOUDFLARE_API_TOKEN`, and the zone ID from the domain's overview page as the variable `CLOUDFLARE_ZONE_ID`.
3. In Cloudflare Pages, connect this repository. Leave the build command empty and set the output directory to `site`. Then add `bloodpkgs.org` as its custom domain.

Don't verify `bloodpkgs.org` in GitHub's Pages settings while other people have packages here. GitHub would then [refuse the domain to every account but yours](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/verifying-your-custom-domain-for-github-pages).

When you review a pull request, check that the docs are real, that the repository belongs to the person asking, and that its `github.io` address already redirects to the new subdomain.

The page in [`site`](site) follows the look of [blood-lang.org](https://blood-lang.org/). Its fonts, OpenMono and Anton, are under the [SIL Open Font License](site/fonts).
