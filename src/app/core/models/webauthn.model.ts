export interface WebAuthnRegisterOptions {
  sessionId: string;
  publicKey: WebAuthnPublicKeyCreationOptionsJson;
}

export interface WebAuthnPublicKeyCreationOptionsJson {
  challenge: string;
  rp: PublicKeyCredentialRpEntity;
  user: WebAuthnUserEntityJson;
  pubKeyCredParams: PublicKeyCredentialParameters[];
  timeout?: number;
  attestation?: AttestationConveyancePreference;
  authenticatorSelection?: AuthenticatorSelectionCriteria;
  excludeCredentials?: WebAuthnCredentialDescriptorJson[];
}

export interface WebAuthnUserEntityJson {
  id: string;
  name: string;
  displayName: string;
}

export interface WebAuthnCredentialDescriptorJson {
  id: string;
  type: PublicKeyCredentialType;
  transports?: AuthenticatorTransport[];
}

export interface WebAuthnCredentialResponse {
  id: string;
  rawId: string;
  type: string;
  sessionId: string;
  response: {
    clientDataJSON: string;
    attestationObject: string;
    transports?: string[];
  };
  clientExtensionResults: AuthenticationExtensionsClientOutputs;
}

export interface WebAuthnVerificationResponse {
  verified: boolean;
  message?: string;
}
