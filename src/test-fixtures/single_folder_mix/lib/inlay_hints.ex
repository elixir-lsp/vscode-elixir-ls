defmodule SingleFolderMix.InlayHints do
  def combine(left, right), do: left + right

  def run(input) do
    थि = byte_size(input)
    combine(थि, 2)
  end
end
