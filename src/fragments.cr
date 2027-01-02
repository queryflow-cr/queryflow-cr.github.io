# Blocks of Crystal in the guides which are marked with `skip` are parts of
# programs, such as how to register a table with a session you already have.
# They're all compiled in one program, where each is a method with what such a
# block may use as its arguments. None of them runs.
module Fragments
  private ARGUMENTS = {
    "session"       => "QueryFlow::Session",
    "plan"          => "QueryFlow::LogicalPlan",
    "view"          => "QueryFlow::MaterializedView",
    "schema"        => "Arrow::Schema",
    "batch1"        => "Arrow::RecordBatch",
    "batch2"        => "Arrow::RecordBatch",
    "external_conn" => "Arrow::ADBC::Connection",
  }

  # The program with the fragments of every page in *guides*.
  def self.program(guides : Doctopus::Markdown::Folder) : String
    fragments = [] of String
    Dir.glob("#{guides.directory}/**/*.md").sort!.each do |file|
      page = Doctopus::Page.parse(File.read(file), "/", file, tags: guides.tags)
      page.content.each_node do |node|
        next unless node.is_a?(Doctopus::Markdown::CodeBlock)
        fragments << "# #{file}\n#{node.source}" if node.language == "crystal" && node.attributes.has_key?("skip")
      end
    end
    String.build do |io|
      io << %(require "queryflow"\n\n)
      fragments.each_with_index do |code, index|
        io << "def fragment_" << index << '(' << ARGUMENTS.join(", ") { |name, type| "#{name} : #{type}" } << ")\n" << code << "\nend\n\n"
      end
      # The compiler only looks at methods which are called.
      io << "if ARGV.size > 0\n"
      ARGUMENTS.each { |name, type| io << "  " << name << " = uninitialized " << type << '\n' }
      fragments.each_index { |index| io << "  fragment_" << index << '(' << ARGUMENTS.keys.join(", ") << ")\n" }
      io << "end\n"
    end
  end
end
