require "time"

AccountRecord = Struct.new(:id, :effective_date, keyword_init: true)

module WebhookSync
  def self.upsert_from_webhook(payload, received_at: Time.now.utc)
    AccountRecord.new(
      id: payload.fetch(:account_id),
      effective_date: received_at.iso8601
    )
  end
end
