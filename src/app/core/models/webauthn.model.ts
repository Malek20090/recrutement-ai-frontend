export interface WebAuthnRpEntityJson {
  id: string;
  name: string;
}

export interface WebAuthnUserEntityJson {
  id: string;
  name: string;
  displayName: string;
}

export interface WebAuthnCredentialDescriptorJson {
  type: 'public-key';
  id: string;
  transports?: AuthenticatorTransport[];
}

export interface WebAuthnPublicKeyCreationOptionsJson {
  rp: WebAuthnRpEntityJson;
  user: WebAuthnUserEntityJson;
  challenge: string;
  pubKeyCredParams: Array<{ type: 'public-key'; alg: number }>;
  timeout?: number;
  attestation?: AttestationConveyancePreference;
  authenticatorSelection?: AuthenticatorSelectionCriteria;
  excludeCredentials?: WebAuthnCredentialDescriptorJson[];
}

export interface WebAuthnRegistrationOptions {
  publicKey: WebAuthnPublicKeyCreationOptionsJson;
}

export interface WebAuthnPublicKeyRequestOptionsJson {
  challenge: string;
  rpId: string;
  timeout?: number;
  userVerification?: UserVerificationRequirement;
  allowCredentials?: WebAuthnCredentialDescriptorJson[];
}

export interface WebAuthnAuthenticationOptions {
  publicKey: WebAuthnPublicKeyRequestOptionsJson;
}

export interface WebAuthnRegistrationCredentialJson {
  id: string;
  rawId: string;
  type: string;
  response: {
    clientDataJSON: string;
    attestationObject: string;
    transports?: string[];
  };
  clientExtensionResults: AuthenticationExtensionsClientOutputs;
}

export interface WebAuthnAuthenticationCredentialJson {
  id: string;
  rawId: string;
  type: string;
  response: {
    clientDataJSON: string;
    authenticatorData: string;
    signature: string;
    userHandle?: string | null;
  };
  clientExtensionResults: AuthenticationExtensionsClientOutputs;
}

export interface WebAuthnVerifyRequest<T> {
  challenge: string;
  origin: string;
  credential: T;
}
