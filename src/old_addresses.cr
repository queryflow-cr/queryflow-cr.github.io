# The website used to be made with VitePress. These rules keep the addresses
# that it had.
module OldAddresses
  # Spaces and punctuation, as in VitePress. JavaScript's `\s` has more spaces
  # than that of regular expressions in Crystal.
  private SPECIAL = /[\s\x{1680}\x{2028}\x{2029}\x{FEFF}~`!@#$%^&*()\-_+=\[\]{}|\\;:"'“”‘’<>,.?\/]+/

  # The ID that VitePress made from the text of a heading.
  def self.heading_id(text : String) : String
    text.unicode_normalize(:nfkd).gsub(/[\x{0300}-\x{036F}\x{00}-\x{1F}]/, "")
      .gsub(SPECIAL, "-").strip('-').sub(/\A(\d)/, "_\\1").downcase
  end

  # Yields the old and new address of each type whose name only differs from
  # that of another by case. The second one got its kind added to its name, as in
  # `Pg-alias`. Doctopus adds a number.
  def self.each_renamed_type(reference : Doctopus::API::Reference, & : String, String ->) : Nil
    reference.shards.each do |shard|
      shard.types.each do |type|
        path = "#{shard.path}#{type.full_name.gsub(/\(.*?\)/, "").gsub("::", "/")}"
        yield "#{path}-#{type.kind}", type.path if type.path.matches?(/\A#{Regex.escape(path)}-\d+\z/)
      end
    end
  end
end
