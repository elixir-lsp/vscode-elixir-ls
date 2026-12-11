defmodule DocHeredoc do
  @doc """
  Embedded """ stays in the docs.
#          ^^^ comment.documentation.heredoc
    """ # trailing comment
#   ^^^ comment.documentation.heredoc
#         ^^^^^^^^ comment.line !comment.documentation
  def plain, do: :ok
# ^^^ keyword.control !comment

  @doc '''
  Embedded ''' stays in the docs.
#          ^^^ comment.documentation.heredoc
    ''' # trailing comment
#   ^^^ comment.documentation.heredoc
#         ^^^^^^^^ comment.line !comment.documentation
  def single, do: :ok
# ^^^ keyword.control !comment

  @doc ~S"""
  Embedded """ stays in the docs.
#          ^^^ comment.documentation.heredoc
    """ # trailing comment
#   ^^^ comment.documentation.heredoc
#         ^^^^^^^^ comment.line !comment.documentation
  def raw, do: :ok
# ^^^ keyword.control !comment

  @doc ~S'''
  Embedded ''' stays in the docs.
#          ^^^ comment.documentation.heredoc
    ''' # trailing comment
#   ^^^ comment.documentation.heredoc
#         ^^^^^^^^ comment.line !comment.documentation
  def raw_single, do: :ok
# ^^^ keyword.control !comment
end
