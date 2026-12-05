require "time"

PlaybackInfo = Struct.new(:live, :playback_url, :checked_at, keyword_init: true)

class ChannelStream
  def initialize(client)
    @client = client
  end

  def stream_list(channel_id)
    channel = @client.fetch_channel(channel_id)
    active_url = channel[:active_url]
    PlaybackInfo.new(
      live: !active_url.nil?,
      playback_url: active_url,
      checked_at: Time.now.utc.iso8601
    )
  end
end
