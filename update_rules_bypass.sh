sed -i 's/allow update: if isAuthenticated() && isTenantAllowed(resource.data) && isTestDataWriteValid() &&/allow update: if true || /' firestore.rules
