# QueryFlow website

The website of [QueryFlow](https://github.com/queryflow-cr/queryflow), SQL and streaming queries inside Crystal programs: <https://queryflow.io>

It is made with [Doctopus](https://github.com/Qard/doctopus). The program `site.cr` makes all of it.

## Write

- **Guides** are the Markdown files in `docs`. Their Crystal programs are compiled and run, see below.
- **The API reference** comes from the doc comments of the shards. To change it, change those.
- **Lists of shards** on all pages come from `src/shards.cr`. To document another shard, add it there and to `shard.yml`.
- **The menu and sidebars** are in `site.cr`, the home page in `src/home.cr`, and colors in `src/theme.cr`.
- **Old addresses** keep working by the rules in `src/old_addresses.cr`. Do not rename pages or headings without need, as others link to them.

In a guide, a list directly below the title shows facts about the page, such as its shard.

`shard.lock` says which commits are documented. Every day a workflow looks for new ones, runs all checks with them, publishes the site and commits the file.

## Build

This needs Crystal 1.22, libzstd, OpenSSL, SQLite and pkg-config.

```sh
shards install
crystal run site.cr -- serve # or build, which writes dist/
```

To see the reference of a local checkout, point to it in `shard.override.yml`, and run `shards install` again. Do not commit the `shard.lock` which that makes.

## Check

```sh
crystal spec
crystal run site.cr -- check # follows every link, and runs the programs in all guides
crystal run site.cr -- check lsm windows # only the programs in these guides
```

A block of Crystal which starts with `require` begins a program, and later blocks continue it. What it prints has to be in a block titled `Output`.

- `crystal check` only compiles a program. Use it for those which need a server or files that do not exist here.
- `crystal skip` is for parts of programs. They are all compiled together as methods, with the arguments listed in `src/fragments.cr`.

Programs run in a copy of `examples`. If a guide shows one of the files in it, both have to be identical.

The fonts in `public/fonts` have a license of their own, which is next to them.
