import { Checkbox, Form } from "antd";
import { LEGAL } from "../lib/legal";

/** Mandatory unchecked PD consent checkbox with links to Consent + Policy files. */
export default function PdConsentField({ name = "pdConsent" }: { name?: string }) {
  return (
    <Form.Item
      name={name}
      valuePropName="checked"
      rules={[
        {
          validator: (_, value) =>
            value
              ? Promise.resolve()
              : Promise.reject(new Error("Нужно дать согласие на обработку персональных данных")),
        },
      ]}
      style={{ marginBottom: 16 }}
    >
      <Checkbox>
        Я даю согласие на обработку персональных данных в соответствии с{" "}
        <a
          href={LEGAL.consentPath}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(e) => e.stopPropagation()}
        >
          Согласием на обработку персональных данных
        </a>
        {" "}и{" "}
        <a
          href={LEGAL.policyPath}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(e) => e.stopPropagation()}
        >
          Политикой обработки персональных данных
        </a>
      </Checkbox>
    </Form.Item>
  );
}
