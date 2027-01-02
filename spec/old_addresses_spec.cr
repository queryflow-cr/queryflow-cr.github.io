require "spec"
require "doctopus"
require "../src/old_addresses"

describe OldAddresses do
  it "makes the same IDs as VitePress" do
    {
      "Storage & Indexing"                           => "storage-indexing",
      "1. Quick Inspection with show"                => "_1-quick-inspection-with-show",
      "4. Scoped Collection (collect { |batches| })" => "_4-scoped-collection-collect-batches",
      "Vectorized SQL ST_* Functions (33 UDFs)"      => "vectorized-sql-st-functions-33-udfs",
      "First Working Example: Write → Flush → Query" => "first-working-example-write-→-flush-→-query",
      "can't declare module"                         => "can-t-declare-module",
      "QueryFlow is a great fit when you want to…"   => "queryflow-is-a-great-fit-when-you-want-to",
      "Crème\u{a0}brûlée — warm"                     => "creme-brulee-—-warm",
      "\"Quoted\" [list]/\\path"                     => "quoted-list-path",
    }.each { |text, id| OldAddresses.heading_id(text).should eq id }
  end

  it "knows the old addresses of types which only differ by case" do
    site = Doctopus::Site.new("Test")
    site.trailing_slash = false
    folder = Path[File.tempname("queryflow-website")]
    Doctopus::Cache.directory = folder / "cache"
    Dir.mkdir_p(folder / "case/src")
    File.write(folder / "case/src/case.cr", "module Case\n  class PG\n  end\n\n  alias Pg = PG\n\n  class Other\n  end\nend\n")
    begin
      reference = site.reference("/api") do
        shard "case", path: folder / "case"
        shard "again", path: folder / "case"
      end
      reference.pages(site)
      found = {} of String => String
      OldAddresses.each_renamed_type(reference) { |old, new| found[old] = new }
      found["/api/case/Case/Pg-alias"].should eq "/api/case/Case/Pg-2"
      found.size.should eq 2
    ensure
      FileUtils.rm_rf(folder)
    end
  end
end
