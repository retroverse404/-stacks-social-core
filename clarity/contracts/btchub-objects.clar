;; btchub-objects.clar
;; Minimal object binding contract for BTCHub worlds.

(define-constant ERR-NOT-FOUND (err u404))
(define-constant ERR-NOT-OWNER (err u401))

(define-map object-bindings
  { object-id: (string-ascii 64) }
  {
    owner: principal,
    contract-id: (string-ascii 120),
    token-id: uint,
    metadata-uri: (string-utf8 256),
    lobby-id: uint,
    updated-at: uint
  }
)

(define-public (bind-object
  (object-id (string-ascii 64))
  (contract-id (string-ascii 120))
  (token-id uint)
  (metadata-uri (string-utf8 256))
  (lobby-id uint)
)
  (let ((existing (map-get? object-bindings { object-id: object-id })))
    (begin
      ;; First write: anyone can register ownership for their object-id.
      ;; Update: only current owner can modify existing binding.
      (match existing
        current (asserts! (is-eq (get owner current) tx-sender) ERR-NOT-OWNER)
        true
      )

      (map-set object-bindings
        { object-id: object-id }
        {
          owner: tx-sender,
          contract-id: contract-id,
          token-id: token-id,
          metadata-uri: metadata-uri,
          lobby-id: lobby-id,
          updated-at: block-height
        }
      )

      (print {
        action: "bind-object",
        object-id: object-id,
        owner: tx-sender,
        contract-id: contract-id,
        token-id: token-id,
        lobby-id: lobby-id
      })

      (ok true)
    )
  )
)

(define-public (transfer-binding
  (object-id (string-ascii 64))
  (new-owner principal)
)
  (let ((current (unwrap! (map-get? object-bindings { object-id: object-id }) ERR-NOT-FOUND)))
    (begin
      (asserts! (is-eq (get owner current) tx-sender) ERR-NOT-OWNER)
      (map-set object-bindings
        { object-id: object-id }
        (merge current { owner: new-owner, updated-at: block-height })
      )
      (print { action: "transfer-binding", object-id: object-id, from: tx-sender, to: new-owner })
      (ok true)
    )
  )
)

(define-read-only (get-binding (object-id (string-ascii 64)))
  (map-get? object-bindings { object-id: object-id })
)

(define-read-only (is-owner (object-id (string-ascii 64)) (user principal))
  (match (map-get? object-bindings { object-id: object-id })
    entry (ok (is-eq (get owner entry) user))
    (ok false)
  )
)
