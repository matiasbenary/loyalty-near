// Loyalty card contract — deployed once as a global contract, reused by every merchant.
// Each merchant account does `use_global_contract` + `init(config)` and owns its own state.
//
// One mechanic: stamps. A card is `goal` stamps long, and everything a customer can get is an
// offer priced in stamps — including the card's own reward, which `init` puts on the board as the
// first one. So there is a single way to claim anything: buy it, and the shop hands it over.
use near_sdk::json_types::Base64VecU8;
use near_sdk::store::IterableMap;
use near_sdk::{AccountId, BorshStorageKey, PanicOnDefault, env, near, require};

/// Everything the "Design your card" form collects.
#[near(serializers = [json, borsh])]
#[derive(Clone)]
pub struct CardConfig {
    pub name: String,
    /// Hex color picked in the form, e.g. "#12A87A".
    pub color: String,
    /// Emoji or logo URL.
    pub icon: String,
    /// Stamps that fill the card. Also what the reward on the board costs.
    pub goal: u32,
}

#[near(serializers = [json])]
pub struct Card {
    pub balance: u32,
    /// Stamps that fill the card.
    pub goal: u32,
    /// The card is full. What that is worth is whatever is on the board at that price.
    pub can_redeem: bool,
}

/// Something the merchant hands over for stamps. Removing one leaves existing claims alone:
/// a claim copies the title and cost it was bought at.
#[near(serializers = [json, borsh])]
#[derive(Clone)]
pub struct Offer {
    pub id: u32,
    pub title: String,
    pub cost: u32,
    /// `None` is unlimited.
    pub stock: Option<u32>,
}

/// A customer paid for an offer and owes nothing: this is what waits on the shop's screen until
/// they are handed it. The customer carries nothing — there is no code for them to present.
#[near(serializers = [json, borsh])]
#[derive(Clone)]
pub struct Claim {
    pub id: u32,
    pub customer: AccountId,
    pub title: String,
    pub cost: u32,
    pub fulfilled: bool,
}

/// Everything a counter screen needs, in one view call.
#[near(serializers = [json])]
pub struct Counter {
    pub config: CardConfig,
    pub customers: Vec<(AccountId, u32)>,
    pub card: Option<Card>,
    pub offers: Vec<Offer>,
    pub pending_claims: u32,
    /// What the card grants on enrolment.
    pub welcome: u32,
    /// Lets the platform re-derive the code in the current QR. See `set_enroll_hash`.
    pub enroll_version: u32,
    /// The last till code collected. The next one issued has to beat it.
    pub last_sale: u64,
}

#[derive(BorshStorageKey)]
#[near]
enum StorageKey {
    Balances,
    Offers,
    Claims,
}

#[near(contract_state)]
#[derive(PanicOnDefault)]
pub struct Contract {
    owner: AccountId,
    config: CardConfig,
    balances: IterableMap<AccountId, u32>,
    /// sha256 of the code the enrolment QR carries. Only the hash lives here, so reading the
    /// state does not let anyone enrol — they have to have seen the QR.
    enroll_hash: Option<Vec<u8>>,
    enroll_version: u32,
    welcome: u32,
    offers: IterableMap<u32, Offer>,
    claims: IterableMap<u32, Claim>,
    /// Shared by offers and claims: they live in different maps, ids never collide.
    next_id: u32,
    /// Kept as a counter because `get_counter` runs on every screen and claims only pile up.
    pending_claims: u32,
    /// Highest till code already collected — 8 bytes instead of a set that grows with every sale.
    // ponytail: monotonic, so one till at a time. Two tills sharing a shop would race and the
    // slower one's QR would die; per-till nonce ranges if a shop ever runs two.
    // A millisecond timestamp stays well inside JSON's safe integer range, so no U64 wrapper.
    last_sale: u64,
}

#[near]
impl Contract {
    /// `reward` is what a full card buys — put on the board as the shop's first offer, so a shop
    /// always has something to claim and there is no second kind of reward to redeem.
    /// `enroll_hash` is the sha256 of the enrolment code; without it nobody can `join` yet.
    #[init]
    pub fn init(
        config: CardConfig,
        reward: String,
        owner: Option<AccountId>,
        enroll_hash: Option<Base64VecU8>,
        welcome: Option<u32>,
    ) -> Self {
        validate(&config);
        require!(!reward.trim().is_empty(), "the reward needs a name");
        let welcome = welcome.unwrap_or_else(|| 1.min(max_welcome(config.goal)));
        require_welcome(config.goal, welcome);
        let mut contract = Self {
            owner: owner.unwrap_or_else(env::predecessor_account_id),
            balances: IterableMap::new(StorageKey::Balances),
            enroll_hash: enroll_hash.map(Into::into),
            enroll_version: 0,
            welcome,
            offers: IterableMap::new(StorageKey::Offers),
            claims: IterableMap::new(StorageKey::Claims),
            next_id: 0,
            pending_claims: 0,
            last_sale: 0,
            config,
        };
        let id = contract.take_id();
        let cost = contract.config.goal;
        contract.offers.insert(id, Offer { id, title: reward, cost, stock: None });
        contract
    }

    /* --- The customer's own two calls. Both arrive as meta-transactions. --------------- */

    /// Scanning the QR: the card, and the first stamp on it, in one call. Once per account —
    /// that is what stops the welcome stamp being farmed, and the platform paying for the
    /// accounts doing the farming.
    pub fn join(&mut self, code: String) -> Card {
        let hash = self
            .enroll_hash
            .as_ref()
            .unwrap_or_else(|| env::panic_str("This shop is not handing out cards"));
        require!(&env::sha256(code.as_bytes()) == hash, "That code is not valid any more");
        let customer = env::predecessor_account_id();
        require!(!self.balances.contains_key(&customer), "You already have this card");
        self.balances.insert(customer.clone(), self.welcome);
        env::log_str(&format!("join {customer} = {}", self.welcome));
        self.get_card(customer)
    }

    /// The one way anything is claimed: the customer spends their stamps and it joins the shop's queue.
    pub fn buy_offer(&mut self, id: u32) -> Claim {
        let mut offer = self.take_offer(id);
        let customer = env::predecessor_account_id();
        let balance = self.balance_of(&customer);
        require!(balance >= offer.cost, "Not enough stamps for this one yet");
        if let Some(stock) = offer.stock {
            require!(stock > 0, "This one is sold out");
            offer.stock = Some(stock - 1);
        }
        self.balances.insert(customer.clone(), balance - offer.cost);
        let claim = Claim {
            id: self.take_id(),
            customer,
            title: offer.title.clone(),
            cost: offer.cost,
            fulfilled: false,
        };
        self.claims.insert(claim.id, claim.clone());
        self.offers.insert(id, offer);
        self.pending_claims += 1;
        env::log_str(&format!("buy {} <- {} = {}", claim.cost, claim.customer, claim.id));
        claim
    }

    /// The card off a phone and onto an account its holder can log back into. The balance and
    /// anything still waiting at the counter go with it. The old account is left at zero rather
    /// than removed, so the key that moved cannot come back for a second welcome stamp.
    pub fn move_card(&mut self, to: AccountId) -> Card {
        let from = env::predecessor_account_id();
        require!(from != to, "The card is already there");
        require!(self.balances.contains_key(&from), "There is no card here to move");
        let moved = self.balance_of(&from) + self.balance_of(&to);
        self.balances.insert(from.clone(), 0);
        self.balances.insert(to.clone(), moved);
        // A fulfilled claim is history and stays under the name it was handed over to.
        let waiting: Vec<u32> = self
            .claims
            .iter()
            .filter(|(_, claim)| claim.customer == from && !claim.fulfilled)
            .map(|(id, _)| *id)
            .collect();
        for id in waiting {
            let mut claim = self.claims[&id].clone();
            claim.customer = to.clone();
            self.claims.insert(id, claim);
        }
        env::log_str(&format!("move {from} -> {to} = {moved}"));
        self.get_card(to)
    }

    /* --- The shop's board ------------------------------------------------------------- */

    pub fn add_offer(&mut self, title: String, cost: u32, stock: Option<u32>) -> u32 {
        self.assert_owner();
        require!(!title.trim().is_empty(), "an offer needs a title");
        require!(cost > 0, "cost must be positive");
        let offer = Offer {
            id: self.take_id(),
            title,
            cost,
            stock,
        };
        let id = offer.id;
        self.offers.insert(id, offer);
        id
    }

    /// Takes the offer off the board. Claims already bought stay valid.
    pub fn remove_offer(&mut self, id: u32) {
        self.assert_owner();
        require!(self.offers.remove(&id).is_some(), "No such offer");
    }

    /// Handed over at the counter. Not idempotent on purpose: a second go at the same claim has to
    /// be refused out loud, or the shop gives the same thing away twice.
    pub fn fulfil_claim(&mut self, id: u32) -> Claim {
        self.assert_owner();
        let mut claim = self
            .claims
            .get(&id)
            .cloned()
            .unwrap_or_else(|| env::panic_str("No such claim"));
        require!(!claim.fulfilled, "This one was already handed over");
        claim.fulfilled = true;
        self.claims.insert(id, claim.clone());
        self.pending_claims -= 1;
        env::log_str(&format!("fulfil {id} -> {}", claim.customer));
        claim
    }

    /// Rotates the enrolment QR: the old code stops working. The hash comes from the platform
    /// already computed, so the code itself never lands in the chain's history.
    pub fn set_enroll_hash(&mut self, hash: Base64VecU8) {
        self.assert_owner();
        self.enroll_hash = Some(hash.into());
        self.enroll_version += 1;
    }

    /// Merchant stamps a customer's card. One stamp, one visit — the counter has no other gesture.
    // ponytail: no `amount`. A shop owing three stamps taps three times; add the argument back if
    // that ever gets old.
    pub fn earn(&mut self, customer: AccountId) -> u32 {
        self.assert_owner();
        self.credit(customer, 1)
    }

    /// The customer scanned the till's QR instead of handing their own over.
    ///
    /// Owner-only, exactly like `earn`: the code in the QR is signed and checked by the relay,
    /// which is the only thing that holds the secret, so the contract never has to know about it.
    /// What the contract does hold is `nonce`, and that is what makes a photographed QR worthless
    /// — it has to beat every sale already collected, so the same code never works twice.
    pub fn earn_sale(&mut self, customer: AccountId, amount: u32, nonce: u64) -> u32 {
        self.assert_owner();
        require!(nonce > self.last_sale, "That code has already been used");
        self.last_sale = nonce;
        self.credit(customer, amount)
    }

    /// Edit the card design/rules (same form, later). Balances stay as they are.
    pub fn update_config(&mut self, config: CardConfig) {
        self.assert_owner();
        validate(&config);
        // A shop shortening the card below the welcome stamp filled in a form correctly; clamp
        // rather than panicking at them.
        self.welcome = self.welcome.min(max_welcome(config.goal));
        // Whatever a full card used to buy still costs a full card. Without this, moving the goal
        // silently leaves the reward priced at a number the card can no longer reach.
        if let Some(mut reward) = self.offers.values().find(|o| o.cost == self.config.goal).cloned() {
            reward.cost = config.goal;
            self.offers.insert(reward.id, reward);
        }
        self.config = config;
    }

    pub fn get_config(&self) -> &CardConfig {
        &self.config
    }

    /// One call for the whole counter screen: card design, customers, and one customer's card.
    pub fn get_counter(&self, customer: Option<AccountId>) -> Counter {
        Counter {
            config: self.config.clone(),
            customers: self
                .get_customers(None, None)
                .into_iter()
                .map(|(a, b)| (a.clone(), b))
                .collect(),
            card: customer.map(|c| self.get_card(c)),
            offers: self.get_offers(),
            pending_claims: self.pending_claims,
            welcome: self.welcome,
            enroll_version: self.enroll_version,
            last_sale: self.last_sale,
        }
    }

    /// Cheapest by cost, so the customer sees what they can afford first.
    pub fn get_offers(&self) -> Vec<Offer> {
        let mut offers: Vec<Offer> = self.offers.values().cloned().collect();
        offers.sort_by_key(|o| (o.cost, o.id));
        offers
    }

    /// `customer` given: that customer's claims, for their card. Omitted: the shop's whole queue.
    // ponytail: scans every claim. Fine at a counter's volumes; add a per-customer index when a
    // shop has tens of thousands of them.
    pub fn get_claims(
        &self,
        customer: Option<AccountId>,
        from_index: Option<u32>,
        limit: Option<u32>,
    ) -> Vec<Claim> {
        self.claims
            .values()
            .filter(|c| customer.as_ref().is_none_or(|who| &c.customer == who))
            .skip(from_index.unwrap_or(0) as usize)
            .take(limit.unwrap_or(50) as usize)
            .cloned()
            .collect()
    }

    pub fn get_claim(&self, id: u32) -> Option<&Claim> {
        self.claims.get(&id)
    }

    pub fn get_owner(&self) -> &AccountId {
        &self.owner
    }

    pub fn get_card(&self, customer: AccountId) -> Card {
        let balance = self.balance_of(&customer);
        let goal = self.config.goal;
        Card {
            balance,
            goal,
            can_redeem: balance >= goal,
        }
    }

    /// Paginated customer list for the merchant dashboard.
    pub fn get_customers(&self, from_index: Option<u32>, limit: Option<u32>) -> Vec<(&AccountId, u32)> {
        self.balances
            .iter()
            .skip(from_index.unwrap_or(0) as usize)
            .take(limit.unwrap_or(50) as usize)
            .map(|(a, b)| (a, *b))
            .collect()
    }

    fn credit(&mut self, customer: AccountId, amount: u32) -> u32 {
        require!(amount > 0, "amount must be positive");
        let balance = self.balance_of(&customer) + amount;
        self.balances.insert(customer.clone(), balance);
        env::log_str(&format!("earn {amount} -> {customer} = {balance}"));
        balance
    }

    fn balance_of(&self, customer: &AccountId) -> u32 {
        self.balances.get(customer).copied().unwrap_or(0)
    }

    fn take_id(&mut self) -> u32 {
        self.next_id += 1;
        self.next_id
    }

    fn take_offer(&self, id: u32) -> Offer {
        self.offers
            .get(&id)
            .cloned()
            .unwrap_or_else(|| env::panic_str("No such offer"))
    }

    fn assert_owner(&self) {
        require!(
            env::predecessor_account_id() == self.owner,
            "Only the merchant can call this"
        );
    }
}

/// The welcome stamp must never be the whole card, or signing up *is* the reward.
fn max_welcome(goal: u32) -> u32 {
    goal.saturating_sub(1)
}

fn require_welcome(goal: u32, welcome: u32) {
    require!(
        welcome <= max_welcome(goal),
        "the welcome stamp must be below the goal"
    );
}

fn validate(config: &CardConfig) {
    require!(!config.name.trim().is_empty(), "the card needs a name");
    require!(config.goal > 0, "goal must be positive");
}

#[cfg(test)]
mod tests {
    use super::*;
    use near_sdk::test_utils::{VMContextBuilder, accounts};
    use near_sdk::testing_env;

    fn config(goal: u32) -> CardConfig {
        CardConfig {
            name: "Coffee Nino".to_string(),
            color: "#12A87A".to_string(),
            icon: "☕".to_string(),
            goal,
        }
    }

    /// What the enrolment QR carries. Only its hash reaches the contract.
    const CODE: &str = "s3cr3t-in-the-qr";
    const REWARD: &str = "A free coffee";

    fn as_(who: AccountId) {
        testing_env!(VMContextBuilder::new().predecessor_account_id(who).build());
    }

    fn setup(goal: u32) -> Contract {
        setup_with_welcome(goal, None)
    }

    fn setup_with_welcome(goal: u32, welcome: Option<u32>) -> Contract {
        // accounts(0) is the merchant, accounts(1) the customer
        as_(accounts(0));
        let hash = Base64VecU8::from(env::sha256(CODE.as_bytes()));
        Contract::init(config(goal), REWARD.to_string(), None, Some(hash), welcome)
    }

    /// The counter's only gesture, n times — the merchant has to be the caller.
    fn stamp(c: &mut Contract, who: AccountId, n: u32) -> u32 {
        let mut balance = 0;
        for _ in 0..n {
            balance = c.earn(who.clone());
        }
        balance
    }

    #[test]
    fn stamps_add_up_to_a_full_card() {
        let mut c = setup(10);
        stamp(&mut c, accounts(1), 9);
        assert!(!c.get_card(accounts(1)).can_redeem);
        assert_eq!(c.earn(accounts(1)), 10);
        assert!(c.get_card(accounts(1)).can_redeem);
    }

    /// The whole point of the simplification: the card's own reward is an ordinary offer, claimed
    /// exactly the way anything else on the board is.
    #[test]
    fn the_reward_is_on_the_board_and_claimed_like_anything_else() {
        let mut c = setup(10);
        let board = c.get_offers();
        assert_eq!(board.len(), 1);
        assert_eq!((board[0].title.as_str(), board[0].cost), (REWARD, 10));

        stamp(&mut c, accounts(1), 10);
        as_(accounts(1));
        let claim = c.buy_offer(board[0].id);
        assert_eq!((claim.title.as_str(), claim.cost, claim.fulfilled), (REWARD, 10, false));
        assert_eq!(c.get_card(accounts(1)).balance, 0);

        as_(accounts(0));
        assert!(c.fulfil_claim(claim.id).fulfilled);
        assert_eq!(c.get_counter(None).pending_claims, 0);
    }

    #[test]
    #[should_panic(expected = "Not enough stamps")]
    fn a_half_full_card_buys_nothing() {
        let mut c = setup(10);
        let reward = c.get_offers()[0].id;
        stamp(&mut c, accounts(1), 9);
        as_(accounts(1));
        c.buy_offer(reward);
    }

    #[test]
    #[should_panic(expected = "Only the merchant")]
    fn only_owner_can_earn() {
        let mut c = setup(10);
        as_(accounts(1));
        c.earn(accounts(1));
    }

    /* --- Enrolment ------------------------------------------------------------------- */

    #[test]
    fn join_hands_over_the_card_and_the_first_stamp() {
        let mut c = setup(10);
        as_(accounts(1));
        let card = c.join(CODE.to_string());
        assert_eq!((card.balance, card.goal, card.can_redeem), (1, 10, false));
        assert_eq!(c.get_customers(None, None), vec![(&accounts(1), 1)]);
    }

    #[test]
    #[should_panic(expected = "already have this card")]
    fn joining_twice_is_refused() {
        let mut c = setup(10);
        as_(accounts(1));
        c.join(CODE.to_string());
        c.join(CODE.to_string());
    }

    /* --- Moving the card onto a login ------------------------------------------------- */

    #[test]
    fn a_card_moves_with_its_balance_and_its_vouchers() {
        let mut c = setup(100);
        let id = c.add_offer("A bag of beans".to_string(), 40, Some(1));
        stamp(&mut c, accounts(1), 60);
        stamp(&mut c, accounts(2), 5);

        as_(accounts(1));
        let claim = c.buy_offer(id);
        // accounts(2) is the login: it already collects here, so the two balances merge.
        assert_eq!(c.move_card(accounts(2)).balance, 25);
        assert_eq!(c.get_claims(Some(accounts(2)), None, None).len(), 1);
        assert_eq!(c.get_claims(Some(accounts(1)), None, None).len(), 0);
        assert_eq!(c.get_claim(claim.id).unwrap().customer, accounts(2));
        // Left at zero, not removed — which is what keeps `join` from handing out a second welcome.
        assert_eq!(c.get_card(accounts(1)).balance, 0);
        assert_eq!(c.get_customers(None, None).len(), 2);
    }

    #[test]
    #[should_panic(expected = "already have this card")]
    fn a_moved_card_cannot_re_join_for_another_welcome() {
        let mut c = setup(10);
        as_(accounts(1));
        c.join(CODE.to_string());
        c.move_card(accounts(2));
        c.join(CODE.to_string());
    }

    #[test]
    #[should_panic(expected = "no card here to move")]
    fn a_phone_with_no_card_has_nothing_to_move() {
        let mut c = setup(10);
        as_(accounts(1));
        c.move_card(accounts(2));
    }

    #[test]
    #[should_panic(expected = "not valid any more")]
    fn joining_with_the_wrong_code_is_refused() {
        let mut c = setup(10);
        as_(accounts(1));
        c.join("guessed".to_string());
    }

    #[test]
    #[should_panic(expected = "not valid any more")]
    fn rotating_the_code_kills_the_old_qr() {
        let mut c = setup(10);
        c.set_enroll_hash(Base64VecU8::from(env::sha256(b"the-new-one")));
        assert_eq!(c.enroll_version, 1);
        as_(accounts(1));
        c.join(CODE.to_string());
    }

    /* --- The till's QR: the customer scans, the sale lands once ---------------------- */

    #[test]
    fn a_scanned_sale_lands() {
        let mut c = setup(10);
        assert_eq!(c.earn_sale(accounts(1), 1, 1_700_000_000_000), 1);
        assert_eq!(c.get_counter(None).last_sale, 1_700_000_000_000);
    }

    #[test]
    #[should_panic(expected = "already been used")]
    fn the_same_sale_code_never_works_twice() {
        let mut c = setup(10);
        c.earn_sale(accounts(1), 1, 1_700_000_000_000);
        c.earn_sale(accounts(2), 1, 1_700_000_000_000);
    }

    /// A photographed QR is worthless the moment any later sale is collected.
    #[test]
    #[should_panic(expected = "already been used")]
    fn a_photographed_qr_dies_at_the_next_sale() {
        let mut c = setup(10);
        c.earn_sale(accounts(1), 1, 1_700_000_000_500);
        c.earn_sale(accounts(2), 1, 1_700_000_000_400);
    }

    #[test]
    #[should_panic(expected = "Only the merchant")]
    fn a_customer_cannot_collect_a_sale_on_their_own() {
        let mut c = setup(10);
        as_(accounts(1));
        c.earn_sale(accounts(1), 99, 1_700_000_000_000);
    }

    /* --- The board ------------------------------------------------------------------- */

    #[test]
    #[should_panic(expected = "already handed over")]
    fn a_claim_cannot_be_handed_over_twice() {
        let mut c = setup(10);
        let id = c.add_offer("A free pastry".to_string(), 2, None);
        stamp(&mut c, accounts(1), 5);
        as_(accounts(1));
        let claim = c.buy_offer(id);
        as_(accounts(0));
        c.fulfil_claim(claim.id);
        c.fulfil_claim(claim.id);
    }

    #[test]
    #[should_panic(expected = "sold out")]
    fn stock_runs_out() {
        let mut c = setup(10);
        let id = c.add_offer("The last one".to_string(), 1, Some(1));
        stamp(&mut c, accounts(1), 5);
        as_(accounts(1));
        c.buy_offer(id);
        c.buy_offer(id);
    }

    #[test]
    fn removing_an_offer_leaves_its_claims_alone() {
        let mut c = setup(10);
        let id = c.add_offer("A pastry".to_string(), 2, None);
        stamp(&mut c, accounts(1), 5);
        as_(accounts(1));
        let claim = c.buy_offer(id);
        as_(accounts(0));
        c.remove_offer(id);
        assert_eq!(c.get_offers().len(), 1); // the reward is still there
        assert_eq!(c.get_claim(claim.id).unwrap().title, "A pastry");
    }

    #[test]
    fn offers_come_back_cheapest_first() {
        let mut c = setup(10);
        c.add_offer("Dear".to_string(), 9, None);
        c.add_offer("Cheap".to_string(), 1, None);
        assert_eq!(
            c.get_offers().iter().map(|o| o.cost).collect::<Vec<_>>(),
            vec![1, 9, 10]
        );
    }

    /* --- The welcome stamp can never be the whole card ------------------------------- */

    #[test]
    #[should_panic(expected = "below the goal")]
    fn a_welcome_that_fills_the_card_is_refused() {
        setup_with_welcome(10, Some(10));
    }

    #[test]
    fn shortening_the_card_clamps_the_welcome_stamp() {
        let mut c = setup_with_welcome(10, Some(5));
        c.update_config(config(3));
        assert_eq!(c.welcome, 2);
    }

    /// Moving the goal must not leave the reward priced where no card can reach it.
    #[test]
    fn shortening_the_card_reprices_what_a_full_card_buys() {
        let mut c = setup(10);
        c.add_offer("A pastry".to_string(), 3, None);
        c.update_config(config(6));
        let board = c.get_offers();
        assert_eq!(
            board.iter().map(|o| (o.title.as_str(), o.cost)).collect::<Vec<_>>(),
            vec![("A pastry", 3), (REWARD, 6)]
        );
    }

    #[test]
    fn a_one_stamp_card_cannot_be_won_by_signing_up() {
        let c = setup(1);
        assert_eq!(c.welcome, 0);
    }
}
