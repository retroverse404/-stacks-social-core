;; btchub-lobby.clar
;; Minimal lobby + flow-state anchor contract for BTCHub.

(define-constant ERR-NOT-FOUND (err u404))
(define-constant ERR-NOT-OWNER (err u401))
(define-constant ERR-CLOSED (err u410))
(define-constant ERR-ALREADY-JOINED (err u409))
(define-constant ERR-INVALID-STATE (err u422))

(define-constant STATUS-OPEN u0)
(define-constant STATUS-ACTIVE u1)
(define-constant STATUS-CLOSED u2)

(define-constant FLOW-LOBBY u0)
(define-constant FLOW-ROOM u1)
(define-constant FLOW-MODULE u2)
(define-constant FLOW-ACTION u3)
(define-constant FLOW-CLOSED u4)

(define-data-var lobby-count uint u0)

(define-map lobbies
  { id: uint }
  {
    owner: principal,
    status: uint,
    flow-state: uint,
    entry-fee: uint,
    created-at: uint
  }
)

(define-map lobby-members
  { lobby-id: uint, user: principal }
  {
    role: uint,
    joined-at: uint
  }
)

(define-private (next-lobby-id)
  (let ((next (+ (var-get lobby-count) u1)))
    (begin
      (var-set lobby-count next)
      next
    )
  )
)

(define-private (is-valid-transition (from uint) (to uint))
  (or
    (and (is-eq from FLOW-LOBBY) (or (is-eq to FLOW-ROOM) (is-eq to FLOW-CLOSED)))
    (and (is-eq from FLOW-ROOM) (or (is-eq to FLOW-MODULE) (is-eq to FLOW-CLOSED)))
    (and (is-eq from FLOW-MODULE) (or (is-eq to FLOW-ACTION) (is-eq to FLOW-ROOM) (is-eq to FLOW-CLOSED)))
    (and (is-eq from FLOW-ACTION) (or (is-eq to FLOW-ROOM) (is-eq to FLOW-MODULE) (is-eq to FLOW-CLOSED)))
  )
)

(define-public (create-lobby (entry-fee uint))
  (let ((id (next-lobby-id)))
    (begin
      (map-set lobbies
        { id: id }
        {
          owner: tx-sender,
          status: STATUS-OPEN,
          flow-state: FLOW-LOBBY,
          entry-fee: entry-fee,
          created-at: block-height
        }
      )
      ;; role: u1 = host
      (map-set lobby-members
        { lobby-id: id, user: tx-sender }
        { role: u1, joined-at: block-height }
      )
      (print { action: "create-lobby", id: id, owner: tx-sender, entry-fee: entry-fee })
      (ok id)
    )
  )
)

(define-public (join (id uint))
  (let ((lobby (unwrap! (map-get? lobbies { id: id }) ERR-NOT-FOUND)))
    (begin
      (asserts! (not (is-eq (get status lobby) STATUS-CLOSED)) ERR-CLOSED)
      (asserts! (is-none (map-get? lobby-members { lobby-id: id, user: tx-sender })) ERR-ALREADY-JOINED)

      ;; role: u0 = listener/speaker default for now
      (map-set lobby-members
        { lobby-id: id, user: tx-sender }
        { role: u0, joined-at: block-height }
      )

      (map-set lobbies
        { id: id }
        (merge lobby { status: STATUS-ACTIVE })
      )

      (print { action: "join", id: id, user: tx-sender })
      (ok true)
    )
  )
)

(define-public (set-flow-state (id uint) (next-state uint))
  (let ((lobby (unwrap! (map-get? lobbies { id: id }) ERR-NOT-FOUND)))
    (begin
      (asserts! (is-eq (get owner lobby) tx-sender) ERR-NOT-OWNER)
      (asserts! (is-valid-transition (get flow-state lobby) next-state) ERR-INVALID-STATE)

      (map-set lobbies
        { id: id }
        (merge lobby {
          flow-state: next-state,
          status: (if (is-eq next-state FLOW-CLOSED) STATUS-CLOSED (get status lobby))
        })
      )

      (print { action: "set-flow-state", id: id, from: (get flow-state lobby), to: next-state })
      (ok true)
    )
  )
)

(define-public (close-lobby (id uint))
  (let ((lobby (unwrap! (map-get? lobbies { id: id }) ERR-NOT-FOUND)))
    (begin
      (asserts! (is-eq (get owner lobby) tx-sender) ERR-NOT-OWNER)
      (map-set lobbies
        { id: id }
        (merge lobby { status: STATUS-CLOSED, flow-state: FLOW-CLOSED })
      )
      (print { action: "close-lobby", id: id, owner: tx-sender })
      (ok true)
    )
  )
)

(define-read-only (get-lobby (id uint))
  (map-get? lobbies { id: id })
)

(define-read-only (get-member (id uint) (user principal))
  (map-get? lobby-members { lobby-id: id, user: user })
)
