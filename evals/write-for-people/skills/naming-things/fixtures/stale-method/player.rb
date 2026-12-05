require_relative "stream"

class PlayerPresenter
  def initialize(channel_stream)
    @channel_stream = channel_stream
  end

  def render_state(channel_id)
    status = @channel_stream.stream_list(channel_id)
    status.live ? "Playing #{status.playback_url}" : "Offline"
  end
end
