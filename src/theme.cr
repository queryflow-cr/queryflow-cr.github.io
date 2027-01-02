# In the logo, violet panes form a Q and a cyan one flows out of it. Here,
# violet is for what you write, and cyan for the results.
class Theme < Doctopus::DefaultTheme
  map Doctopus::Markdown::CodeBlock, Program
  map Doctopus::API::Shard, ShardPage
end

# A block of code. What a program prints is joined to the bottom of it.
class Program < Doctopus::Views::CodeBlock
  global_styles <<-CSS
    :root {
      --font: "Red Hat Text", system-ui, sans-serif;
      --font-display: "Red Hat Display", "Red Hat Text", system-ui, sans-serif;
      --font-code: "Red Hat Mono", ui-monospace, Menlo, monospace;
      --accent: #7451f6;
      --accent-text: light-dark(#5a36d6, #b9a5ff);
      --background: light-dark(#ffffff, #10131c);
      --surface: light-dark(#f4f4f9, #1a1e2b);
      --code-background: light-dark(#f8f7fd, #161a26);
      --text: light-dark(#2b3244, #ced3e0);
      --heading: light-dark(#0f172a, #f8fafc);
      --muted: light-dark(#566078, #98a2b8);
      --line: light-dark(#dfe1ec, #2a3042);
      --result: light-dark(#eaf7fd, #0d2431);
      --result-line: light-dark(#a5dcf3, #1c526b);
      --result-text: light-dark(#08658f, #6fd3fb);
      --radius: 4px;
    }
    h1, h2, h3, h4 { color: var(--heading); font-family: var(--font-display) }
    code, pre { font-variant-ligatures: none }
    #content :is(h1, h2, h3, h4) code { padding: 0; border: 0; background: none; font-size: 0.9em; letter-spacing: -0.03em }
    .hl-keyword { color: light-dark(#6d33d6, #c0a4ff) }
    .hl-string { color: light-dark(#0b6b62, #7fdcc8) }
    .hl-constant { color: light-dark(#9a4a00, #f3b57c) }
    .hl-function { color: light-dark(#1f56c0, #8fb6ff) }
    .hl-type { color: light-dark(#8c2f86, #eba0e4) }
    .hl-property { color: light-dark(#8c2f86, #eba0e4) }
    CSS

  styles do
    result <<-CSS
      & > figure { background: var(--result); border-color: var(--result-line) }
      & > figure > figcaption { padding-bottom: 0; border: 0; font: 600 0.8rem var(--font); color: var(--result-text) }
      & pre { padding-top: 0.5rem; line-height: 1.45 }
      figure:has(+ &) { margin-bottom: 0; border-bottom: 0; border-end-start-radius: 0; border-end-end-radius: 0 }
      figure + & > figure { margin-top: 0; border-start-start-radius: 0; border-start-end-radius: 0 }
      CSS
  end

  def view
    return super unless node.title == "Output"
    div(class: styles.result) { super }
  end
end

# The overview of a shard also leads to its guide.
class ShardPage < Doctopus::Views::API::Shard
  def facts : Nil
    return super unless node.ref
    span "No version yet"
    node.repository.try { |url| a "Repository", href: url }
  ensure
    guide_for(site, node).try { |guide| a "Guide: #{guide.title}", href: link_to(guide.path) }
  end

  # Shards without versions can only be installed from their branch.
  private def dependency : String?
    return super unless ref = node.ref
    super.try { |yaml| "#{yaml.sub(/\n    version: .*/, "").chomp}\n    branch: #{ref}\n" }
  end
end

class DocsLayout < Doctopus::Layouts::Docs
  # A list directly below the title of a page has facts about it.
  global_styles <<-CSS
    #content article > h1 + ul {
      display: flex; flex-wrap: wrap; gap: 0.25rem 1.75rem; margin: 0 0 2rem; padding: 0.875rem 0; list-style: none;
      border-block: 1px solid var(--line); font-size: 0.9rem;
      & strong { margin-right: 0.15em; font-weight: 500; color: var(--muted) }
    }
    #sidebar summary { display: flex; align-items: baseline; justify-content: space-between; gap: 0.5rem }
    #sidebar summary::after { flex: none; margin-block: 0 }
    CSS

  styles do
    actions "margin-left: auto"
    neighbor "min-width: 0; overflow-wrap: anywhere"
  end

  def page_footer
    render Footer.new
  end
end

class Footer < Doctopus::Component
  private ORGANIZATIONS = %w(queryflow-cr arrow-cr object-store-cr sql-parser-cr algo-cr compress-cr)

  styles do
    root <<-CSS
      display: flex; flex-wrap: wrap; gap: 0.5rem 2rem; justify-content: space-between; padding: 1.75rem clamp(1rem, 3vw, 2rem);
      border-top: 1px solid var(--line); font-size: 0.875rem; color: var(--muted);
      & p { margin: 0 }
      & a { color: inherit }
      CSS
    organizations "display: flex; flex-wrap: wrap; gap: 0.25rem 1rem"
  end

  def view
    footer class: styles.root do
      p "Released under the MIT License."
      nav class: styles.organizations, aria: {label: "Organizations on GitHub"} do
        ORGANIZATIONS.each { |name| a name, href: "https://github.com/#{name}" }
      end
    end
  end
end
