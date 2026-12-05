require "time"
require_relative "sync"

module RenewalCheck
  SECONDS_PER_DAY = 86_400

  def self.past_annual_contract_term?(account, as_of: Time.now.utc)
    contract_start = Time.iso8601(account.effective_date)
    (as_of - contract_start) / SECONDS_PER_DAY > 365
  end
end
